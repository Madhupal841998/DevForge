import { useMemo, useState } from 'react'
import ModuleShell, { readStored, saveProgress, SearchInput, SegmentedTabs } from '../components/ModuleShell'
import { Button, Progress } from '../components/Shared'
import roadmapData from '../data/backendRoadmap.json'

function escapeHtml(value = '') {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
}

function inlineMarkdown(value) {
  return escapeHtml(value)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noreferrer">$1</a>')
}

function markdownToHtml(markdown = '') {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n')
  let html = ''
  let listType = null
  let inCode = false
  let code = []
  let codeLanguage = ''
  let tableRows = []

  const closeList = () => {
    if (listType) {
      html += `</${listType}>`
      listType = null
    }
  }
  const flushTable = () => {
    if (!tableRows.length) return
    html += '<div class="roadmap-table-wrap"><table>'
    tableRows.forEach((row, rowIndex) => {
      if (rowIndex === 1 && /^\s*:?-+:?\s*$/.test(row[0])) return
      const tag = rowIndex === 0 ? 'th' : 'td'
      html += `<tr>${row.map((cell) => `<${tag}>${inlineMarkdown(cell.trim())}</${tag}>`).join('')}</tr>`
    })
    html += '</table></div>'
    tableRows = []
  }

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index]
    if (line.startsWith('```')) {
      if (!inCode) {
        closeList()
        flushTable()
        inCode = true
        codeLanguage = line.slice(3).trim()
        code = []
      } else {
        html += `<pre class="roadmap-code"><span>${escapeHtml(codeLanguage)}</span><code>${escapeHtml(code.join('\n'))}</code></pre>`
        inCode = false
      }
      continue
    }
    if (inCode) {
      code.push(line)
      continue
    }

    if (/^\|.*\|$/.test(line)) {
      closeList()
      tableRows.push(line.slice(1, -1).split('|'))
      continue
    }
    flushTable()

    if (!line.trim()) {
      closeList()
      continue
    }
    const heading = line.match(/^(#{1,6})\s+(.+)$/)
    if (heading) {
      closeList()
      const level = heading[1].length
      html += `<h${level}>${inlineMarkdown(heading[2])}</h${level}>`
      continue
    }
    const unordered = line.match(/^[-*]\s+(.+)$/)
    if (unordered) {
      if (listType !== 'ul') {
        closeList()
        listType = 'ul'
        html += '<ul>'
      }
      html += `<li>${inlineMarkdown(unordered[1])}</li>`
      continue
    }
    const ordered = line.match(/^(\d+)[.)]\s+(.+)$/)
    if (ordered) {
      if (listType !== 'ol') {
        closeList()
        listType = 'ol'
        html += '<ol>'
      }
      html += `<li>${inlineMarkdown(ordered[2])}</li>`
      continue
    }
    if (/^---+$/.test(line.trim())) {
      closeList()
      html += '<hr />'
      continue
    }
    closeList()
    html += `<p>${inlineMarkdown(line.trim())}</p>`
  }
  closeList()
  flushTable()
  if (inCode) html += `<pre class="roadmap-code"><code>${escapeHtml(code.join('\n'))}</code></pre>`
  return html
}

const curriculum = roadmapData.phases

function readProgress() {
  try { return readStored('devforge-roadmap-progress', {}) } catch { return {} }
}

function saveRoadmapProgress(topicId, status) {
  const progress = readProgress()
  const next = { ...progress, [topicId]: { status, updatedAt: new Date().toISOString() } }
  localStorage.setItem('devforge-roadmap-progress', JSON.stringify(next))
  saveProgress()
  return next
}

function extractModelAnswer(markdown) {
  const lines = markdown.split(/\r?\n/)
  for (let index = 0; index < lines.length; index += 1) {
    if (/^#{2,6}\s+.*interview answer/i.test(lines[index])) {
      return lines.slice(index + 1).join('\n').split(/\n#{2,6}\s+/)[0].trim()
    }
  }
  const important = lines.filter((line) => /^[-*>]?\s*(Definition|Simple meaning|Why it is needed)/i.test(line))
  return important.join('\n').trim() || lines.filter((line) => line.trim() && !line.startsWith('#')).slice(0, 8).join('\n')
}

function localEvaluate(answer, modelAnswer, question) {
  const normalizedAnswer = answer.toLowerCase()
  const terms = [...new Set([
    ...question.toLowerCase().match(/[a-z][a-z-]{3,}/g)?.slice(0, 12) || [],
    ...modelAnswer.toLowerCase().match(/[a-z][a-z-]{3,}/g)?.slice(0, 20) || [],
  ])].filter((term) => !['what', 'explain', 'should', 'would', 'when', 'with', 'from', 'this', 'that', 'your'].includes(term))
  const matched = terms.filter((term) => normalizedAnswer.includes(term))
  const coverage = terms.length ? matched.length / terms.length : 0
  const lengthScore = Math.min(1, answer.trim().length / 180)
  const structureScore = /because|however|trade-?off|for example|consider|first|then|failure|edge/i.test(answer) ? 1 : 0.55
  const correctness = Math.round((coverage * 0.65 + lengthScore * 0.2 + structureScore * 0.15) * 100)
  const score = Math.max(0, Math.min(100, correctness))
  return {
    score,
    breakdown: {
      technicalAccuracy: Math.round(coverage * 100),
      completeness: Math.round((coverage * 0.7 + lengthScore * 0.3) * 100),
      problemSolving: Math.round(structureScore * 100),
      communication: Math.round(Math.min(1, answer.trim().split(/\s+/).length / 80) * 100),
    },
    explanation: score >= 80
      ? 'Strong answer: you covered the central concepts and gave a structured explanation.'
      : score >= 55
        ? 'Partial answer: add missing technical terms, a concrete example, and failure/edge-case reasoning.'
        : 'This answer needs more technical depth. Explain the concept, why it matters, how it works, and one backend example.',
    missingTerms: terms.filter((term) => !normalizedAnswer.includes(term)).slice(0, 8),
  }
}

async function optionalAiEvaluate(answer, modelAnswer, question, settings) {
  if (!settings?.endpoint?.trim()) return null
  const endpoint = settings.endpoint.replace(/\/$/, '')
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: settings.model || 'llama3.2',
      stream: false,
      prompt: `Evaluate this backend engineering interview answer.\nQuestion: ${question}\nModel answer: ${modelAnswer}\nLearner answer: ${answer}\nReturn a concise JSON object with score, technicalAccuracy, completeness, problemSolving, communication, explanation, missingTerms.`,
    }),
  })
  if (!response.ok) throw new Error(`AI endpoint returned ${response.status}`)
  const result = await response.json()
  const text = result.response || result.choices?.[0]?.message?.content || ''
  const jsonMatch = text.match(/\{[\s\S]*\}/)
  if (!jsonMatch) return null
  const parsed = JSON.parse(jsonMatch[0])
  return {
    score: Number(parsed.score) || 0,
    breakdown: {
      technicalAccuracy: Number(parsed.technicalAccuracy) || 0,
      completeness: Number(parsed.completeness) || 0,
      problemSolving: Number(parsed.problemSolving) || 0,
      communication: Number(parsed.communication) || 0,
    },
    explanation: parsed.explanation || 'The AI evaluation was completed.',
    missingTerms: Array.isArray(parsed.missingTerms) ? parsed.missingTerms : [],
  }
}

export default function RoadmapModule() {
  const [mode, setMode] = useState('roadmap')
  const [search, setSearch] = useState('')
  const [activePhase, setActivePhase] = useState(0)
  const [activeTopic, setActiveTopic] = useState(0)
  const [progress, setProgress] = useState(readProgress)
  const [quizIndex, setQuizIndex] = useState(0)
  const [quizAnswers, setQuizAnswers] = useState({})
  const [attemptHistory, setAttemptHistory] = useState(() => readStored('devforge-roadmap-attempts', []))
  const [interviewIndex, setInterviewIndex] = useState(0)
  const [difficulty, setDifficulty] = useState('Beginner')
  const [interviewSet, setInterviewSet] = useState('topic')
  const [interviewAnswer, setInterviewAnswer] = useState('')
  const [interviewResult, setInterviewResult] = useState(null)
  const [evaluating, setEvaluating] = useState(false)
  const [aiSettings, setAiSettings] = useState(() => readStored('devforge-ai-settings', { endpoint: '', model: 'llama3.2' }))

  const visiblePhases = useMemo(() => {
    const needle = search.trim().toLowerCase()
    if (!needle) return curriculum
    return curriculum.filter((phase) =>
      `${phase.title} ${phase.fallbackName} ${phase.markdown}`.toLowerCase().includes(needle)
    )
  }, [search])

  const phase = visiblePhases.find((item) => item.number === activePhase) || visiblePhases[0] || curriculum[0]
  const selectedTopic = phase?.topics[Math.min(activeTopic, phase.topics.length - 1)] || null
  const phaseProgress = phase ? phase.topics.filter((topic) => progress[topic.id]?.status === 'completed').length : 0
  const phasePercent = phase ? Math.round((phaseProgress / phase.topics.length) * 100) : 0

  const selectPhase = (phaseNumber) => {
    setActivePhase(phaseNumber)
    setActiveTopic(0)
    setQuizIndex(0)
    setQuizAnswers({})
    setInterviewIndex(0)
    setInterviewResult(null)
  }

  const topicProgress = progress[selectedTopic?.id]?.status
  const markTopic = (status) => {
    if (!selectedTopic) return
    const next = saveRoadmapProgress(selectedTopic.id, status)
    setProgress(next)
  }

  const topicText = selectedTopic?.markdown || ''
  const modelAnswer = extractModelAnswer(topicText)
  const quizQuestions = useMemo(() => {
    if (!selectedTopic) return []
    const title = selectedTopic.title
    return [
      {
        prompt: `What is the main backend purpose of ${title}?`,
        options: [
          `To model, implement, and operate ${title} correctly in a backend system`,
          'To replace all application code',
          'To avoid requirements and testing',
        ],
        answer: 0,
        explanation: `The source material explains ${title} as a backend engineering concept that should be applied based on requirements and trade-offs.`,
      },
      {
        prompt: `In production, ${title} should be handled with which priority?`,
        options: ['Only as a happy-path feature', 'Correctness, edge cases, observability, and failure behavior', 'Maximum complexity at all times'],
        answer: 1,
        explanation: 'Backend engineering requires explicit edge-case, failure, observability, and production considerations.',
      },
      {
        prompt: `The best way to prepare for an interview question about ${title} is to:`,
        options: ['Memorize a name without examples', 'Explain definition, internals, trade-offs, example, and common mistakes', 'Skip the practice problems'],
        answer: 1,
        explanation: 'A strong interview answer connects the concept to mechanics, practical use, trade-offs, and real failures.',
      },
    ]
  }, [selectedTopic])

  const answerQuiz = (optionIndex) => {
    if (quizAnswers[quizIndex] !== undefined) return
    const next = { ...quizAnswers, [quizIndex]: optionIndex }
    setQuizAnswers(next)
    if (Object.keys(next).length === quizQuestions.length) {
      const score = quizQuestions.reduce((total, question, index) =>
        total + (next[index] === question.answer ? 1 : 0), 0)
      const attempt = {
        id: crypto.randomUUID?.() || `${Date.now()}`,
        type: 'quiz',
        topicId: selectedTopic.id,
        topic: selectedTopic.title,
        difficulty: 'Topic',
        level: 'Knowledge check',
        question: `${quizQuestions.length}-question knowledge check`,
        answer: `${Object.keys(next).length} answers`,
        result: {
          score: Math.round((score / quizQuestions.length) * 100),
          breakdown: {
            technicalAccuracy: Math.round((score / quizQuestions.length) * 100),
            completeness: 100,
            problemSolving: 75,
            communication: 100,
          },
          explanation: `${score} of ${quizQuestions.length} questions answered correctly.`,
          missingTerms: [],
        },
        createdAt: new Date().toISOString(),
        aiUsed: false,
      }
      const attempts = [...attemptHistory, attempt]
      setAttemptHistory(attempts)
      localStorage.setItem('devforge-roadmap-attempts', JSON.stringify(attempts))
    }
  }

  const quizScore = quizQuestions.reduce((score, question, index) =>
    score + (quizAnswers[index] === question.answer ? 1 : 0), 0)

  const interviewQuestions = useMemo(() => {
    if (interviewSet === 'rapid') {
      return roadmapData.rapidFire.map((item) => ({
        level: item.number <= 22 ? 'Beginner' : item.number <= 55 ? 'Intermediate' : 'Advanced',
        question: item.question,
        modelAnswer: '',
        followUps: [],
        redFlags: '',
      }))
    }
    if (interviewSet === 'mock') {
      return roadmapData.mockRounds.flatMap((round) =>
        round.questions.map((question, index) => ({
          level: round.title.includes('LLD') || round.title.includes('HLD') ? 'Advanced' : index < 2 ? 'Intermediate' : 'Advanced',
          question,
          round: round.title,
          modelAnswer: '',
          followUps: [],
          redFlags: '',
        }))
      )
    }
    const matching = roadmapData.interviewBank.filter((item) =>
      selectedTopic && (
        item.title.toLowerCase() === selectedTopic.title.toLowerCase()
        || item.title.toLowerCase().includes(selectedTopic.title.toLowerCase())
        || selectedTopic.title.toLowerCase().includes(item.title.toLowerCase())
      )
    )
    if (matching.length) {
      return matching.map((item) => ({
        level: difficulty,
        question: difficulty === 'Beginner'
          ? `${item.definition || `Explain ${item.title}.`} Why would a backend engineer use it?`
          : difficulty === 'Intermediate'
            ? `How does ${item.title} work internally? Cover one tradeoff and one failure or edge case.`
            : `Debug or redesign a production system involving ${item.title}. Walk through investigation, observability, tradeoffs, edge cases, and safeguards.`,
        modelAnswer: item.modelAnswer,
        followUps: item.followUps,
        redFlags: item.redFlags,
        topicTitle: item.title,
      }))
    }
    const title = selectedTopic?.title || 'this backend concept'
    return [
      { level: 'Beginner', question: `Explain ${title} in simple terms. Why would a backend engineer use it?`, modelAnswer: extractModelAnswer(topicText), followUps: [], redFlags: '' },
      { level: 'Intermediate', question: `How does ${title} work internally, and what trade-offs or failure modes should a production system consider?`, modelAnswer: extractModelAnswer(topicText), followUps: [], redFlags: '' },
      { level: 'Advanced', question: `You are debugging or redesigning a backend system where ${title} is involved. Walk through your investigation, decision process, observability, edge cases, and production safeguards.`, modelAnswer: extractModelAnswer(topicText), followUps: [], redFlags: '' },
    ]
  }, [selectedTopic, interviewSet, difficulty, topicText])

  const evaluateInterview = async () => {
    if (!interviewAnswer.trim()) return
    setEvaluating(true)
    const question = interviewQuestions[interviewIndex]
    const answerModel = question.modelAnswer || modelAnswer
    let result
    try {
      result = await optionalAiEvaluate(interviewAnswer, answerModel, question.question, aiSettings)
    } catch (error) {
      result = null
    }
    if (!result) result = localEvaluate(interviewAnswer, modelAnswer, question.question)
    setInterviewResult(result)
    const attempts = [...attemptHistory, {
      id: crypto.randomUUID?.() || `${Date.now()}`,
      type: 'interview',
      topicId: selectedTopic.id,
      topic: selectedTopic.title,
      difficulty,
      level: question.level,
      question: question.question,
      answer: interviewAnswer,
      result,
      createdAt: new Date().toISOString(),
      aiUsed: Boolean(aiSettings.endpoint),
    }]
    setAttemptHistory(attempts)
    localStorage.setItem('devforge-roadmap-attempts', JSON.stringify(attempts))
    setEvaluating(false)
  }

  const saveAiSettings = (next) => {
    setAiSettings(next)
    localStorage.setItem('devforge-ai-settings', JSON.stringify(next))
  }

  const weakConcepts = attemptHistory
    .filter((item) => item.result?.score < 70)
    .reduce((counts, item) => {
      counts[item.topic] = (counts[item.topic] || 0) + 1
      return counts
    }, {})

  const exportProgress = () => {
    const payload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    progress,
    attempts: attemptHistory,
    aiSettings: aiSettings.endpoint ? { endpointConfigured: true, model: aiSettings.model } : { endpointConfigured: false },
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'devforge-backend-roadmap-progress.json'
    link.click()
    URL.revokeObjectURL(url)
  }

  const importProgress = async (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    try {
    const payload = JSON.parse(await file.text())
    if (payload.progress && typeof payload.progress === 'object') {
      setProgress(payload.progress)
      localStorage.setItem('devforge-roadmap-progress', JSON.stringify(payload.progress))
    }
    if (Array.isArray(payload.attempts)) {
      setAttemptHistory(payload.attempts)
      localStorage.setItem('devforge-roadmap-attempts', JSON.stringify(payload.attempts))
    }
    } catch {
    window.alert('The progress file could not be read.')
    } finally {
    event.target.value = ''
    }
  }

  const overallCompleted = Object.values(progress).filter((item) => item.status === 'completed').length
  const overallTopics = curriculum.reduce((count, item) => count + item.topics.length, 0)

  return (
    <ModuleShell
      eyebrow="Zero to expert"
      title="Backend Engineering Roadmap"
      description="Learn the complete roadmap in sequence, connect concepts to real backend work, practice, take assessments, and prepare for interviews."
      icon="network"
      stats={[
        { value: curriculum.length, label: 'phases' },
        { value: overallTopics, label: 'topics' },
        { value: overallCompleted, label: 'completed' },
        { value: attemptHistory.length, label: 'attempts' },
      ]}
      actions={
        <div className="module-toolbar">
          <SegmentedTabs
            items={[
              { id: 'roadmap', label: 'Roadmap' },
              { id: 'learn', label: 'Learn' },
              { id: 'assessment', label: 'Assessment' },
              { id: 'interview', label: 'Mock interview' },
              { id: 'history', label: 'History' },
            ]}
            value={mode}
            onChange={setMode}
            label="Backend roadmap mode"
          />
          <SearchInput value={search} onChange={setSearch} placeholder="Search roadmap and concepts" />
        </div>
      }
    >
      {mode === 'roadmap' && (
        <div className="roadmap-overview">
          <div className="roadmap-progress-card">
            <div><p className="eyebrow">Overall mastery</p><h2>{Math.round((overallCompleted / overallTopics) * 100)}% complete</h2></div>
            <Progress value={Math.round((overallCompleted / overallTopics) * 100)} label="Overall roadmap completion" />
          </div>
          <div className="roadmap-phase-grid">
            {visiblePhases.map((item) => {
              const completed = item.topics.filter((topic) => progress[topic.id]?.status === 'completed').length
              const percent = Math.round((completed / item.topics.length) * 100)
              return (
                <button type="button" className="roadmap-phase-card" key={item.id} onClick={() => { selectPhase(item.number); setMode('learn') }}>
                  <span className="phase-number">{String(item.number).padStart(2, '0')}</span>
                  <div><p className="eyebrow">{completed ? 'In progress / complete' : 'Phase'}</p><h3>{item.title}</h3><small>{item.topics.length} topics · {completed}/{item.topics.length} completed</small></div>
                  <Progress value={percent} label={`${item.title}: ${percent}% complete`} />
                </button>
              )
            })}
          </div>
        </div>
      )}

      {(mode === 'learn' || mode === 'assessment' || mode === 'interview') && (
        <div className="roadmap-workspace">
          <aside className="roadmap-phase-list">
            <div className="roadmap-list-heading"><span>Learning path</span><small>{phasePercent}%</small></div>
            {visiblePhases.map((item) => (
              <button type="button" className={item.number === phase?.number ? 'active' : ''} key={item.id} onClick={() => selectPhase(item.number)}>
                <span>{String(item.number).padStart(2, '0')}</span><b>{item.title}</b>
              </button>
            ))}
          </aside>
          <section className="roadmap-content">
            {mode === 'learn' && selectedTopic && (
              <>
                <article className="lesson-card large roadmap-lesson">
                  <div className="card-toolbar">
                    <span className="lesson-type">Phase {phase.number} · Topic {activeTopic + 1} of {phase.topics.length}</span>
                    <span className="source-reference">Source: {selectedTopic.source}</span>
                  </div>
                  <h2>{selectedTopic.title}</h2>
                  <Progress value={topicProgress === 'completed' ? 100 : topicProgress === 'in_progress' ? 50 : 0} label="Topic completion" />
                  <div className="roadmap-markdown" dangerouslySetInnerHTML={{ __html: markdownToHtml(selectedTopic.markdown) }} />
                  <div className="complete-row">
                    <span>{topicProgress === 'completed' ? 'Topic completed' : 'Mark progress for this topic'}</span>
                    <div className="roadmap-actions">
                      {topicProgress !== 'completed' && <Button onClick={() => markTopic('in_progress')}>In progress</Button>}
                      <Button variant="primary-button" onClick={() => markTopic(topicProgress === 'completed' ? 'in_progress' : 'completed')}>
                        {topicProgress === 'completed' ? 'Reopen topic' : 'Mark complete'}
                      </Button>
                    </div>
                  </div>
                </article>
                <div className="roadmap-topic-nav">
                  <Button onClick={() => setActiveTopic((value) => Math.max(0, value - 1))} disabled={activeTopic === 0}>← Previous topic</Button>
                  <Button variant="primary-button" onClick={() => setActiveTopic((value) => Math.min(phase.topics.length - 1, value + 1))} disabled={activeTopic === phase.topics.length - 1}>Next topic →</Button>
                </div>
              </>
            )}

            {mode === 'assessment' && (
              <section className="roadmap-assessment">
                <div className="roadmap-assessment-intro">
                  <p className="eyebrow">Knowledge check</p>
                  <h2>{selectedTopic?.title}</h2>
                  <p>Answer each question, review the explanation, and build topic proficiency.</p>
                  <div className="quiz-progress"><span>Question {quizIndex + 1} of {quizQuestions.length}</span><b>{quizScore} correct</b></div>
                  <Progress value={((Object.keys(quizAnswers).length) / quizQuestions.length) * 100} label="Quiz progress" />
                </div>
                {quizQuestions.length ? (
                  <article className="assessment-card quiz-question-card">
                    <h3>{quizQuestions[quizIndex].prompt}</h3>
                    <div className="quiz-options">
                      {quizQuestions[quizIndex].options.map((option, optionIndex) => {
                        const selected = quizAnswers[quizIndex]
                        const state = selected !== undefined
                          ? optionIndex === quizQuestions[quizIndex].answer ? 'correct' : selected === optionIndex ? 'wrong' : ''
                          : ''
                        return (
                          <button type="button" key={option} className={state} disabled={selected !== undefined} onClick={() => answerQuiz(optionIndex)}>
                            {option}
                          </button>
                        )
                      })}
                    </div>
                    {quizAnswers[quizIndex] !== undefined && (
                      <p className={`quiz-feedback ${quizAnswers[quizIndex] === quizQuestions[quizIndex].answer ? 'correct-text' : 'wrong-text'}`}>
                        {quizAnswers[quizIndex] === quizQuestions[quizIndex].answer ? '✓ Correct. ' : '× Not quite. '}
                        {quizQuestions[quizIndex].explanation}
                      </p>
                    )}
                    <div className="quiz-actions">
                      <Button onClick={() => setQuizIndex((value) => Math.max(0, value - 1))}>← Previous</Button>
                      <Button variant="primary-button" onClick={() => setQuizIndex((value) => Math.min(quizQuestions.length - 1, value + 1))}>Next →</Button>
                    </div>
                  </article>
                ) : null}
              </section>
            )}

            {mode === 'interview' && (
              <section className="roadmap-interview">
                <div className="interview-toolbar">
                  <SegmentedTabs
                    items={[
                      { id: 'topic', label: 'Topic' },
                      { id: 'mock', label: '6-round mock' },
                      { id: 'rapid', label: 'Rapid 65' },
                    ]}
                    value={interviewSet}
                    onChange={(value) => { setInterviewSet(value); setInterviewIndex(0); setInterviewAnswer(''); setInterviewResult(null) }}
                    label="Mock interview format"
                  />
                  <label>Difficulty
                    <select value={difficulty} onChange={(event) => setDifficulty(event.target.value)}>
                      <option>Beginner</option><option>Intermediate</option><option>Advanced</option>
                    </select>
                  </label>
                  <label>AI provider
                    <input
                      value={aiSettings.endpoint}
                      placeholder="Optional Ollama endpoint"
                      onChange={(event) => saveAiSettings({ ...aiSettings, endpoint: event.target.value })}
                    />
                  </label>
                  <input
                    className="roadmap-model-input"
                    value={aiSettings.model}
                    aria-label="AI model"
                    placeholder="Model"
                    onChange={(event) => saveAiSettings({ ...aiSettings, model: event.target.value })}
                  />
                </div>
                <article className="assessment-card interview-card">
                  <div className="card-toolbar">
                    <span className="lesson-type">{interviewQuestions[interviewIndex]?.level} interview</span>
                    {interviewQuestions[interviewIndex]?.round && <span>{interviewQuestions[interviewIndex].round}</span>}
                    <span>{interviewIndex + 1} / {interviewQuestions.length}</span>
                  </div>
                  <h3>{interviewQuestions[interviewIndex]?.question}</h3>
                  <textarea
                    value={interviewAnswer}
                    onChange={(event) => setInterviewAnswer(event.target.value)}
                    placeholder="Structure your answer: definition, mechanics, trade-offs, example, edge cases, and production safeguards."
                    rows={9}
                  />
                  <div className="interview-actions">
                    <Button onClick={() => { setInterviewIndex((value) => Math.max(0, value - 1)); setInterviewAnswer(''); setInterviewResult(null) }}>← Previous</Button>
                    <Button variant="primary-button" onClick={evaluateInterview} disabled={evaluating || !interviewAnswer.trim()}>
                      {evaluating ? 'Evaluating…' : 'Evaluate answer'}
                    </Button>
                    <Button onClick={() => { setInterviewIndex((value) => Math.min(interviewQuestions.length - 1, value + 1)); setInterviewAnswer(''); setInterviewResult(null) }}>Follow-up →</Button>
                  </div>
                </article>
                {interviewResult && (
                  <article className="assessment-card interview-feedback">
                    <p className="eyebrow">Evaluation</p>
                    <h2>{interviewResult.score}% · {interviewResult.score >= 80 ? 'Strong' : interviewResult.score >= 55 ? 'Needs improvement' : 'Revision required'}</h2>
                    <div className="score-breakdown">
                      {Object.entries(interviewResult.breakdown).map(([label, value]) => (
                        <div key={label}><span>{label.replace(/([A-Z])/g, ' $1').trim()}</span><b>{value}%</b><Progress value={value} label={`${label}: ${value}%`} /></div>
                      ))}
                    </div>
                    <p>{interviewResult.explanation}</p>
                    {interviewResult.missingTerms?.length > 0 && <p><b>Review terms:</b> {interviewResult.missingTerms.join(', ')}</p>}
                    {interviewQuestions[interviewIndex]?.followUps?.length > 0 && (
                      <div className="interview-followups">
                        <b>Source follow-ups</b>
                        <ul>{interviewQuestions[interviewIndex].followUps.map((item, index) => <li key={index}>{item}</li>)}</ul>
                      </div>
                    )}
                    {interviewQuestions[interviewIndex]?.redFlags && (
                      <p><b>Red flags:</b> {interviewQuestions[interviewIndex].redFlags}</p>
                    )}
                    <details className="model-answer">
                      <summary>Reveal model answer</summary>
                      <div className="roadmap-markdown" dangerouslySetInnerHTML={{ __html: markdownToHtml(interviewQuestions[interviewIndex]?.modelAnswer || modelAnswer || 'Use the topic lesson to explain the definition, internal behavior, trade-offs, example, edge cases, and production considerations.') }} />
                    </details>
                  </article>
                )}
              </section>
            )}
          </section>
        </div>
      )}

      {mode === 'history' && (
        <div className="roadmap-history">
          <article className="panel roadmap-progress-actions">
            <p className="eyebrow">Portable progress</p>
            <h2>Back up or restore</h2>
            <p>Export your topic and assessment history, or restore a previous export.</p>
            <div className="roadmap-actions">
              <Button variant="primary-button" onClick={exportProgress}>Export progress</Button>
              <label className="button ghost-button roadmap-import-button">
                Import
                <input type="file" accept="application/json,.json" onChange={importProgress} />
              </label>
            </div>
          </article>
          <article className="panel">
            <p className="eyebrow">Performance</p>
            <h2>{attemptHistory.length ? `${Math.round(attemptHistory.reduce((sum, item) => sum + item.result.score, 0) / attemptHistory.length)}% average` : 'No attempts yet'}</h2>
            <p>Complete interviews and topic assessments to build your performance history.</p>
          </article>
          <article className="panel">
            <p className="eyebrow">Weak concepts</p>
            {Object.keys(weakConcepts).length ? Object.entries(weakConcepts).map(([topic, count]) => (
              <div className="weak-concept" key={topic}><b>{topic}</b><span>{count} attempts to revise</span></div>
            )) : <p>Weak concepts will appear after low-scoring attempts.</p>}
          </article>
          <article className="panel history-list">
            <p className="eyebrow">Assessment history</p>
            {attemptHistory.slice().reverse().map((attempt) => (
              <div className="history-item" key={attempt.id}>
                <div><b>{attempt.topic}</b><span>{attempt.level} · {attempt.difficulty}</span></div>
                <strong>{attempt.result.score}%</strong>
              </div>
            ))}
          </article>
        </div>
      )}
    </ModuleShell>
  )
}
