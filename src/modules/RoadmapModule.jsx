import { useEffect, useMemo, useState } from 'react'
import ModuleShell, { readStored, saveProgress, SearchInput, SegmentedTabs } from '../components/ModuleShell'
import { Button, Progress } from '../components/Shared'
import roadmapData from '../data/backendRoadmap.json'
import gapCoverage from '../data/gapCoverage.json'
import devopsCoverage from '../data/devopsCoverage'
import behavioralQuestions from '../data/behavioralQuestions.json'
import { extendRoadmapCurriculum } from '../utils/roadmapCurriculum'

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

const curriculum = extendRoadmapCurriculum(roadmapData.phases, gapCoverage, devopsCoverage, behavioralQuestions)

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

function findInterviewReference(question) {
  const normalized = question.toLowerCase()
  return roadmapData.interviewBank.find((item) => {
    const title = item.title.toLowerCase().replace(/[`]/g, '')
    return title.length > 3 && normalized.includes(title)
  })
}

const localEvaluationStopWords = new Set([
  'what', 'explain', 'should', 'would', 'when', 'with', 'from', 'this', 'that', 'your',
  'they', 'them', 'then', 'than', 'have', 'into', 'about', 'there', 'their', 'which',
  'name', 'does', 'give', 'each', 'call', 'used', 'using', 'must', 'only', 'also',
])

function localEvaluate(answer, modelAnswer, question) {
  const normalize = (value) => value.toLowerCase()
    .match(/[a-z][a-z-]{3,}/g)
    ?.map((term) => term.replace(/ies$/, 'y').replace(/(ing|ed|es|s)$/, ''))
    .filter((term) => !localEvaluationStopWords.has(term)) || []
  const answerTerms = new Set(normalize(answer))
  const terms = [...new Set([...normalize(question), ...normalize(modelAnswer)])]
  const matched = terms.filter((term) => answerTerms.has(term))
  const coverage = terms.length ? matched.length / terms.length : 0
  const normalizedAnswer = normalize(answer)
  const wordCount = answer.trim().split(/\s+/).length
  const depth = Math.min(1, wordCount / 35)
  const structure = /because|however|trade-?off|example|consider|first|then|failure|edge|risk|while/i.test(answer) ? 1 : 0.5
  const clarity = Math.min(1, wordCount / 24)
  const tradeoff = /trade.?off|however|instead of|rather than|cost|benefit|consistency|latency/i.test(answer) ? 1 : 0
  const failureHandling = /failure|fail|retry|timeout|edge case|rollback|duplicate|outage|recovery/i.test(answer) ? 1 : 0
  const example = /for example|e\.g\.|such as|in production|for instance|\b\d+\b|```/i.test(answer) ? 1 : 0
  const correctness = Math.round((
    coverage * 0.25
    + depth * 0.15
    + structure * 0.15
    + tradeoff * 0.15
    + failureHandling * 0.15
    + example * 0.1
    + clarity * 0.05
  ) * 100)
  const score = Math.max(0, Math.min(100, correctness))
  return {
    score,
    breakdown: {
      keywordCoverage: Math.round(coverage * 100),
      answerDepth: Math.round(depth * 100),
      structure: Math.round(structure * 100),
      tradeoffs: Math.round(tradeoff * 100),
      failureHandling: Math.round(failureHandling * 100),
      examples: Math.round(example * 100),
      clarity: Math.round(clarity * 100),
    },
    explanation: score >= 80
      ? 'Strong structured heuristic: relevant terms, trade-offs, examples, and failure reasoning are present. This is not a semantic correctness review.'
      : score >= 55
        ? 'Partial structured heuristic: strengthen the mechanics, trade-offs, concrete example, and failure/edge-case reasoning. This score is not an AI judgment.'
        : 'The offline rubric found limited evidence of depth. Explain how it works, why it matters, a concrete example, a trade-off, and one failure mode; it cannot judge semantic correctness.',
    missingTerms: terms.filter((term) => !normalizedAnswer.includes(term)).slice(0, 8),
  }
}

function localEvaluateBehavioral(answer) {
  const checks = [
    ['Situation', /\b(when|during|while|context|project|incident|team|customer)\b/i],
    ['Task', /\b(my role|i was responsible|i owned|goal|needed to|asked me|task was)\b/i],
    ['Action', /\b(i (?:led|built|changed|decided|investigated|implemented|communicated|worked|designed|tested|coordinated|created|reviewed|proposed))\b/i],
    ['Result', /\b(result|outcome|impact|improved|reduced|increased|delivered|so that|by \d+|from .+ to)\b/i],
    ['Reflection', /\b(learned|lesson|next time|in hindsight|would change|since then)\b/i],
  ]
  const breakdown = Object.fromEntries(checks.map(([label, pattern]) => [label, pattern.test(answer) ? 100 : 0]))
  const score = Math.round(Object.values(breakdown).reduce((total, value) => total + value, 0) / checks.length)
  const missingTerms = checks.filter(([label]) => breakdown[label] === 0).map(([label]) => label)
  return {
    score,
    breakdown,
    explanation: 'Offline STAR structure check only. It checks for story components, not truth, impact quality, or semantic correctness.',
    missingTerms,
  }
}

function parseEvaluation(text) {
  const jsonMatch = text.match(/\{[\s\S]*\}/)
  if (!jsonMatch) throw new Error('The model response did not contain a valid JSON evaluation.')
  const parsed = JSON.parse(jsonMatch[0])
  const score = Number(parsed.score)
  if (!Number.isFinite(score) || score < 0 || score > 100) {
    throw new Error('The model returned an invalid score.')
  }
  return {
    score: Math.round(score),
    breakdown: {
      technicalAccuracy: Math.max(0, Math.min(100, Number(parsed.technicalAccuracy) || 0)),
      completeness: Math.max(0, Math.min(100, Number(parsed.completeness) || 0)),
      problemSolving: Math.max(0, Math.min(100, Number(parsed.problemSolving) || 0)),
      communication: Math.max(0, Math.min(100, Number(parsed.communication) || 0)),
    },
    explanation: typeof parsed.explanation === 'string' ? parsed.explanation : 'Evaluation completed.',
    missingTerms: Array.isArray(parsed.missingTerms) ? parsed.missingTerms : [],
  }
}

const selfReviewCriteria = [
  'I can explain the concept and when to use it.',
  'I can describe how it works or how I would implement it.',
  'I stated a trade-off and why I chose an approach.',
  'I covered a failure mode, edge case, or test.',
]

function TopicAssessment({ topic, onFinish }) {
  const [answer, setAnswer] = useState('')
  const [checked, setChecked] = useState([])
  const [submitted, setSubmitted] = useState(false)
  const section = topic.markdown.match(/(?:\*\*11\.\s*Practice problem\*\*|###\s*Practice problem|##\s*Practice problem)([\s\S]*?)(?=\n\*\*12\.|\n---|\n##\s|$)/i)?.[1] || ''
  const task = section.match(/^\s*(?:[-*]\s+|\d+[.)]\s+)(.+)$/m)?.[1]
  const prompt = task || `Explain ${topic.title}, when it is useful, and one important trade-off or failure mode.`

  const toggleCriterion = (criterion) => {
    setChecked((current) => current.includes(criterion)
      ? current.filter((item) => item !== criterion)
      : [...current, criterion])
  }

  const submit = () => {
    if (answer.trim().length < 20 || submitted) return
    const score = Math.round((checked.length / selfReviewCriteria.length) * 100)
    setSubmitted(true)
    onFinish({ question: prompt, answer, score, checked })
  }

  return (
    <article className="assessment-card topic-self-assessment">
      <p className="eyebrow">Explain-and-review assessment · {topic.title}</p>
      <h3>{prompt}</h3>
      <p>This is a self-review, not an automatic correctness score. Write your answer first, then check only the criteria you actually covered.</p>
      <textarea value={answer} onChange={(event) => setAnswer(event.target.value)} rows={7} placeholder="Explain it as if answering an interviewer..." disabled={submitted} />
      <fieldset className="self-review-checklist" disabled={submitted}>
        <legend>Answer checklist</legend>
        {selfReviewCriteria.map((criterion) => (
          <label key={criterion}>
            <input type="checkbox" checked={checked.includes(criterion)} onChange={() => toggleCriterion(criterion)} />
            <span>{criterion}</span>
          </label>
        ))}
      </fieldset>
      {submitted
        ? <p className="quiz-feedback" role="status">Self-review saved: {checked.length} of {selfReviewCriteria.length} criteria covered ({Math.round((checked.length / selfReviewCriteria.length) * 100)}%). Compare with the source lesson and try again later.</p>
        : <Button variant="primary-button" disabled={answer.trim().length < 20} onClick={submit}>Save self-review</Button>}
    </article>
  )
}

function evaluationPrompt(answer, modelAnswer, question) {
  return `You are a backend engineering interviewer. Evaluate the learner fairly against technical correctness, completeness, problem solving, and communication. Return ONLY valid JSON with numeric scores from 0 to 100 for score, technicalAccuracy, completeness, problemSolving, communication, a concise explanation, and missingTerms as an array of strings.

Question: ${question}
Reference answer: ${modelAnswer || 'Use sound backend engineering principles. Assess correctness, trade-offs, edge cases, and practical reasoning.'}
Learner answer: ${answer}`
}

async function optionalAiEvaluate(answer, modelAnswer, question, settings, apiKey = '') {
  if (!settings?.endpoint?.trim()) throw new Error('Set an AI endpoint first.')
  const base = settings.endpoint.replace(/\/+$/, '')
  const prompt = evaluationPrompt(answer, modelAnswer, question)
  let url
  let body
  const headers = { 'Content-Type': 'application/json' }

  if (settings.provider === 'openai-compatible') {
    url = /\/chat\/completions$/.test(base) ? base : `${base}/chat/completions`
    body = {
      model: settings.model || 'local-model',
      temperature: 0.1,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: 'Return only valid JSON. Do not include markdown fences.' },
        { role: 'user', content: prompt },
      ],
    }
    if (apiKey) headers.Authorization = `Bearer ${apiKey}`
  } else {
    url = /\/api\/generate$/.test(base) ? base : `${base}/api/generate`
    body = { model: settings.model || 'llama3.2', stream: false, format: 'json', prompt }
  }

  const response = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  })
  if (!response.ok) throw new Error(`AI endpoint returned HTTP ${response.status}. Check the URL, model, and provider settings.`)
  const result = await response.json()
  const text = settings.provider === 'openai-compatible'
    ? result.choices?.[0]?.message?.content
    : result.response
  if (typeof text !== 'string' || !text.trim()) throw new Error('AI endpoint returned an empty response.')
  return parseEvaluation(text)
}

export default function RoadmapModule({ initialMode = 'roadmap' }) {
  const [mode, setMode] = useState(initialMode)
  const [search, setSearch] = useState('')
  const hashParts = window.location.hash.slice(1).split('/')
  const [activePhase, setActivePhase] = useState(Number(hashParts[1]) || 0)
  const [activeTopic, setActiveTopic] = useState(Number(hashParts[2]) || 0)
  const [progress, setProgress] = useState(readProgress)
  const [attemptHistory, setAttemptHistory] = useState(() => readStored('devforge-roadmap-attempts', []))
  const [interviewIndex, setInterviewIndex] = useState(0)
  const [difficulty, setDifficulty] = useState('Beginner')
  const [interviewSet, setInterviewSet] = useState(initialMode === 'interview' ? 'mock' : 'topic')
  const [followUpQuestions, setFollowUpQuestions] = useState([])
  const [interviewAnswer, setInterviewAnswer] = useState('')
  const [interviewResult, setInterviewResult] = useState(null)
  const [evaluating, setEvaluating] = useState(false)
  const [aiSettings, setAiSettings] = useState(() => {
    const saved = readStored('devforge-ai-settings', {})
    return {
      provider: saved.provider || (saved.endpoint ? 'ollama' : 'local-rubric'),
      endpoint: saved.endpoint || (saved.provider === 'ollama' ? 'http://localhost:11434' : ''),
      model: saved.model || (saved.provider === 'ollama' ? 'llama3.2' : 'local-model'),
    }
  })
  const [apiKey, setApiKey] = useState('')
  const [aiStatus, setAiStatus] = useState('')
  const [aiError, setAiError] = useState('')
  const [mockSeconds, setMockSeconds] = useState(120)
  const [mockTimerRunning, setMockTimerRunning] = useState(false)

  useEffect(() => {
    if (!mockTimerRunning || mode !== 'interview' || mockSeconds <= 0) {
      if (mockSeconds <= 0) setMockTimerRunning(false)
      return undefined
    }
    const timer = window.setTimeout(() => setMockSeconds((seconds) => seconds - 1), 1000)
    return () => window.clearTimeout(timer)
  }, [mockTimerRunning, mockSeconds, mode])

  const visiblePhases = useMemo(() => {
    const needle = search.trim().toLowerCase()
    if (!needle) return curriculum
    return curriculum.filter((phase) =>
      `${phase.title} ${phase.fallbackName} ${phase.topics.map((topic) => topic.title).join(' ')}`.toLowerCase().includes(needle)
    )
  }, [search])

  const phase = visiblePhases.find((item) => item.number === activePhase) || visiblePhases[0] || curriculum[0]
  const selectedTopic = phase?.topics[Math.min(activeTopic, phase.topics.length - 1)] || null
  const phaseProgress = phase ? phase.topics.filter((topic) => progress[topic.id]?.status === 'completed').length : 0
  const phasePercent = phase ? Math.round((phaseProgress / phase.topics.length) * 100) : 0

  const selectPhase = (phaseNumber) => {
    setActivePhase(phaseNumber)
    setActiveTopic(0)
    setInterviewIndex(0)
    setFollowUpQuestions([])
    setInterviewAnswer('')
    setInterviewResult(null)
    setMockTimerRunning(false)
    setMockSeconds(120)
    setAiError('')
    setAiStatus('')
    window.location.hash = `roadmap/${phaseNumber}/0`
  }

  const topicProgress = progress[selectedTopic?.id]?.status
  const markTopic = (status) => {
    if (!selectedTopic) return
    const next = saveRoadmapProgress(selectedTopic.id, status)
    setProgress(next)
  }

  const topicText = selectedTopic?.markdown || ''
  const modelAnswer = extractModelAnswer(topicText)
  const saveSelfAssessment = ({ question, answer, score, checked }) => {
    const attempt = {
      id: crypto.randomUUID?.() || `${Date.now()}`,
      type: 'self-review',
      topicId: selectedTopic?.id || '',
      topic: selectedTopic?.title || '',
      difficulty: 'Self-review',
      level: 'Explain and review',
      question,
      answer,
      result: {
        score,
        breakdown: { selfReviewCriteria: score },
        explanation: `${checked.length} of ${selfReviewCriteria.length} self-review criteria selected. This is not an automatic correctness score.`,
        missingTerms: [],
      },
      createdAt: new Date().toISOString(),
      aiUsed: false,
    }
    const attempts = [...attemptHistory, attempt]
    setAttemptHistory(attempts)
    localStorage.setItem('devforge-roadmap-attempts', JSON.stringify(attempts))
  }

  const interviewQuestions = useMemo(() => {
    if (interviewSet === 'rapid') {
      return roadmapData.rapidFire.map((item) => ({
        level: item.number <= 22 ? 'Beginner' : item.number <= 55 ? 'Intermediate' : 'Advanced',
        question: item.question,
        modelAnswer: findInterviewReference(item.question)?.modelAnswer || '',
        followUps: findInterviewReference(item.question)?.followUps || [],
        redFlags: findInterviewReference(item.question)?.redFlags || '',
      }))
    }
    if (interviewSet === 'mock') {
      return roadmapData.mockRounds.flatMap((round) =>
        round.questions.map((question, index) => ({
          level: round.title.includes('LLD') || round.title.includes('HLD') ? 'Advanced' : index < 2 ? 'Intermediate' : 'Advanced',
          question,
          round: round.title,
          modelAnswer: findInterviewReference(question)?.modelAnswer || '',
          followUps: findInterviewReference(question)?.followUps || [],
          redFlags: findInterviewReference(question)?.redFlags || '',
        }))
      )
    }
    if (interviewSet === 'behavioral') {
      return behavioralQuestions.map((item) => ({
        level: 'Behavioral',
        question: item.question,
        round: item.round,
        modelAnswer: item.modelAnswer,
        followUps: item.followUps,
        redFlags: item.redFlags,
      }))
    }
    const phaseToInterviewRound = { 1: '25.1', 2: '25.2', 4: '25.3', 6: '25.4', 10: '25.5', 11: '25.6' }
    const categoryPrefix = phaseToInterviewRound[phase?.number]
    const phaseBank = categoryPrefix
      ? roadmapData.interviewBank.filter((item) => item.category.startsWith(categoryPrefix))
      : roadmapData.interviewBank.filter((item) => item.category === `Phase ${phase?.number}`)
    const topicMatches = (phaseBank.length ? phaseBank : roadmapData.interviewBank).filter((item) =>
      selectedTopic && (
        item.title.toLowerCase() === selectedTopic.title.toLowerCase()
        || item.title.toLowerCase().includes(selectedTopic.title.toLowerCase())
        || selectedTopic.title.toLowerCase().includes(item.title.toLowerCase())
      )
    )
    const matching = phase?.number === 25
      ? roadmapData.interviewBank
      : topicMatches.length ? topicMatches : phaseBank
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
  }, [selectedTopic, interviewSet, difficulty, topicText, phase?.number])

  const sessionQuestions = useMemo(
    () => [...interviewQuestions, ...followUpQuestions],
    [interviewQuestions, followUpQuestions],
  )
  const currentInterviewQuestion = sessionQuestions[interviewIndex]
  const currentReferenceAnswer = currentInterviewQuestion?.modelAnswer
    || (interviewSet === 'topic' ? modelAnswer : '')

  const evaluateInterview = async () => {
    if (!interviewAnswer.trim()) return
    setEvaluating(true)
    setAiError('')
    const question = currentInterviewQuestion
    const answerModel = currentReferenceAnswer
    let result
    let evaluationSource
    try {
      if (aiSettings.provider === 'local-rubric') {
        result = question.level === 'Behavioral'
          ? localEvaluateBehavioral(interviewAnswer)
          : localEvaluate(interviewAnswer, answerModel, question.question)
        evaluationSource = question.level === 'Behavioral'
          ? 'STAR structure check (offline; not AI)'
          : 'Built-in technical heuristic (not AI)'
      } else {
        result = await optionalAiEvaluate(interviewAnswer, answerModel, question.question, aiSettings, apiKey)
        evaluationSource = aiSettings.provider === 'ollama' ? `Ollama · ${aiSettings.model}` : `OpenAI-compatible · ${aiSettings.model}`
      }
    } catch (error) {
      setAiError(error.message)
      setEvaluating(false)
      return
    }
    setInterviewResult({ ...result, evaluationSource })
    const attempts = [...attemptHistory, {
      id: crypto.randomUUID?.() || `${Date.now()}`,
      type: 'interview',
      topicId: selectedTopic?.id || '',
      topic: question.topicTitle || selectedTopic?.title || question.round || 'Interview',
      difficulty,
      level: question.level,
      question: question.question,
      answer: interviewAnswer,
      result: { ...result, evaluationSource },
      createdAt: new Date().toISOString(),
      aiUsed: aiSettings.provider !== 'local-rubric',
      evaluationSource,
    }]
    setAttemptHistory(attempts)
    localStorage.setItem('devforge-roadmap-attempts', JSON.stringify(attempts))
    setEvaluating(false)
    setAiStatus(`Evaluated with ${evaluationSource}.`)
  }

  const saveAiSettings = (next) => {
    setAiSettings(next)
    localStorage.setItem('devforge-ai-settings', JSON.stringify(next))
    setAiStatus('')
    setAiError('')
  }

  const testAiProvider = async () => {
    setAiStatus('')
    setAiError('')
    try {
      await optionalAiEvaluate(
        'I would validate the input, use a transaction, and add idempotency so retries are safe.',
        'Use transactional writes and idempotency keys to protect retried operations.',
        'How do you make a payment endpoint safe to retry?',
        aiSettings,
        apiKey,
      )
      setAiStatus(`Connected to ${aiSettings.provider === 'ollama' ? 'Ollama' : 'OpenAI-compatible provider'} using ${aiSettings.model}.`)
    } catch (error) {
      setAiError(error.message)
    }
  }

  const askFollowUp = () => {
    const question = sessionQuestions[interviewIndex]
    const followUp = question?.followUps?.[0]
    if (!followUp || followUpQuestions.some((item) => item.parentIndex === interviewIndex)) return
    const next = [...followUpQuestions, {
      parentIndex: interviewIndex,
      level: 'Follow-up',
      question: typeof followUp === 'string' ? followUp : followUp.question,
      modelAnswer: (typeof followUp === 'string' ? '' : followUp.answer) || question.modelAnswer || modelAnswer,
      followUps: question.followUps.slice(1),
      redFlags: question.redFlags,
      topicTitle: question.topicTitle || selectedTopic?.title,
    }]
    setFollowUpQuestions(next)
    setInterviewIndex(interviewQuestions.length + next.length - 1)
    setInterviewAnswer('')
    setInterviewResult(null)
    setAiError('')
    setAiStatus('')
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
            {!visiblePhases.length && (
              <div className="empty-state roadmap-empty-search">
                <b>No roadmap phases or topics match "{search.trim()}".</b>
                <small>Try a shorter term such as React, caching, Node, MySQL, HLD, or AWS.</small>
              </div>
            )}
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
          {!search.trim() && (
            <section className="roadmap-cross-track">
              <div className="section-heading compact">
                <div><p className="eyebrow">Gap coverage</p><h2>Connected practice tracks</h2></div>
              </div>
              <div className="roadmap-cross-track-grid">
                {[
                  ['react', 'React', 'Hooks, rendering, state, Next.js'],
                  ['angular', 'Angular', 'RxJS, change detection, forms, DI'],
                  ['aws', 'AWS', 'Compute, storage, networking, IAM'],
                  ['devops', 'DevOps', 'Docker, CI/CD, releases, operations'],
                  ['node-advanced', 'Node Advanced', 'Streams, workers, memory, resilience'],
                ].map(([id, title, detail]) => (
                  <button type="button" key={id} onClick={() => { window.location.hash = id }}>
                    <b>{title}</b><small>{detail}</small><span>Open track →</span>
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {(mode === 'learn' || mode === 'assessment' || mode === 'interview') && (
        !visiblePhases.length ? (
          <div className="empty-state"><b>No roadmap content matches "{search.trim()}".</b><small>Clear search or try Node, React, AWS, MySQL, or system design.</small></div>
        ) : (
        <div className={`roadmap-workspace ${mode === 'interview' ? 'interview-only' : ''}`}>
          {mode !== 'interview' && <aside className="roadmap-phase-list">
            <div className="roadmap-list-heading"><span>Learning path</span><small>{phasePercent}%</small></div>
            {visiblePhases.map((item) => (
              <button type="button" className={item.number === phase?.number ? 'active' : ''} key={item.id} onClick={() => selectPhase(item.number)}>
                <span>{String(item.number).padStart(2, '0')}</span><b>{item.title}</b>
              </button>
            ))}
          </aside>}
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
                  <Button onClick={() => {
                    const next = Math.max(0, activeTopic - 1)
                    setActiveTopic(next)
                    window.location.hash = `roadmap/${phase.number}/${next}`
                  }} disabled={activeTopic === 0}>← Previous topic</Button>
                  <Button variant="primary-button" onClick={() => {
                    const next = Math.min(phase.topics.length - 1, activeTopic + 1)
                    setActiveTopic(next)
                    window.location.hash = `roadmap/${phase.number}/${next}`
                  }} disabled={activeTopic === phase.topics.length - 1}>Next topic →</Button>
                </div>
              </>
            )}

            {mode === 'assessment' && (
              <section className="roadmap-assessment">
                <div className="roadmap-assessment-intro">
                  <p className="eyebrow">Explain-and-review</p>
                  <h2>{selectedTopic?.title}</h2>
                  <p>Write an answer from memory, then compare it with the original lesson and score your coverage honestly.</p>
                  <p className="evaluation-source">Self-review checklist · no trivial distractors · not an AI or correctness score</p>
                </div>
                {selectedTopic && <TopicAssessment key={selectedTopic.id} topic={selectedTopic} onFinish={saveSelfAssessment} />}
              </section>
            )}

            {mode === 'interview' && (
              <section className="roadmap-interview">
                <header className={`interview-header interview-header-${interviewSet}`}>
                  <div>
                    <p className="eyebrow">Interview practice</p>
                    <h2>One session. One question at a time.</h2>
                    <p>Choose a question set, answer, then review feedback and the source model answer.</p>
                  </div>
                  <label className="interview-set-select">Question set
                    <select value={interviewSet} onChange={(event) => {
                      setInterviewSet(event.target.value)
                      setInterviewIndex(0)
                      setFollowUpQuestions([])
                      setInterviewAnswer('')
                      setInterviewResult(null)
                      setAiError('')
                      setAiStatus('')
                    }}>
                      <option value="topic">Selected phase topic drills</option>
                      <option value="mock">Complete 6-round mock interview</option>
                      <option value="behavioral">Behavioral STAR question bank (10)</option>
                      <option value="rapid">Rapid-fire self-test (65)</option>
                    </select>
                  </label>
                  {interviewSet === 'topic' && <label className="interview-set-select">Level
                    <select value={difficulty} onChange={(event) => {
                      setDifficulty(event.target.value)
                      setInterviewIndex(0)
                      setFollowUpQuestions([])
                      setInterviewAnswer('')
                      setInterviewResult(null)
                      setAiError('')
                      setAiStatus('')
                    }}>
                      <option>Beginner</option><option>Intermediate</option><option>Advanced</option>
                    </select>
                  </label>}
                  {interviewSet === 'topic' && <label className="interview-set-select">Phase
                    <select value={phase.number} onChange={(event) => selectPhase(Number(event.target.value))}>
                      {curriculum.map((item) => <option value={item.number} key={item.id}>Phase {item.number}: {item.title}</option>)}
                    </select>
                  </label>}
                </header>

                <details className="ai-settings">
                  <summary>Evaluation settings <span>{aiSettings.provider === 'local-rubric' ? 'Built-in rubric' : aiSettings.provider === 'ollama' ? 'Ollama' : 'OpenAI-compatible'}</span></summary>
                  <div className="ai-settings-fields">
                    <label>Evaluator
                      <select value={aiSettings.provider} onChange={(event) => {
                        const provider = event.target.value
                        saveAiSettings({
                          ...aiSettings,
                          provider,
                          endpoint: provider === 'ollama' ? 'http://localhost:11434' : provider === 'openai-compatible' ? 'http://localhost:1234/v1' : '',
                          model: provider === 'ollama' ? 'llama3.2' : provider === 'openai-compatible' ? 'local-model' : '',
                        })
                      }}>
                        <option value="local-rubric">Built-in rubric (offline, not AI)</option>
                        <option value="ollama">Ollama (local AI)</option>
                        <option value="openai-compatible">OpenAI-compatible endpoint</option>
                      </select>
                    </label>
                    {aiSettings.provider !== 'local-rubric' && <>
                      <label>Endpoint
                        <input
                          value={aiSettings.endpoint}
                          placeholder={aiSettings.provider === 'ollama' ? 'http://localhost:11434' : 'http://localhost:1234/v1'}
                          onChange={(event) => saveAiSettings({ ...aiSettings, endpoint: event.target.value })}
                        />
                      </label>
                      <label>Model
                        <input value={aiSettings.model} placeholder="Model name" onChange={(event) => saveAiSettings({ ...aiSettings, model: event.target.value })} />
                      </label>
                      {aiSettings.provider === 'openai-compatible' && (
                        <label>API key (optional)
                          <input type="password" autoComplete="off" value={apiKey} onChange={(event) => setApiKey(event.target.value)} placeholder="Kept in memory only" />
                        </label>
                      )}
                    </>}
                    <div className="ai-settings-actions">
                      {aiSettings.provider !== 'local-rubric' && <Button onClick={testAiProvider}>Test connection</Button>}
                      <span role="status">{aiStatus}</span>
                      {aiError && <span className="ai-error" role="alert">{aiError}</span>}
                    </div>
                  </div>
                  <p className="ai-privacy-note">AI endpoints receive the question, your answer, and its reference answer. Use Ollama locally to keep evaluation on this device. API keys are held in memory only.</p>
                </details>
                <article className="assessment-card interview-card">
                  <div className="card-toolbar">
                    <span className="lesson-type">{sessionQuestions[interviewIndex]?.level} question</span>
                    {sessionQuestions[interviewIndex]?.round && <span>{sessionQuestions[interviewIndex].round}</span>}
                    <span>{Math.min(interviewIndex + 1, sessionQuestions.length)} / {sessionQuestions.length}</span>
                  </div>
                  {sessionQuestions[interviewIndex] ? (
                    <>
                  {(interviewSet === 'mock' || interviewSet === 'behavioral') && (
                    <div className="mock-timer">
                      <strong>{Math.floor(mockSeconds / 60)}:{String(mockSeconds % 60).padStart(2, '0')}</strong>
                      <span>Speaking timer · structure your answer out loud</span>
                      <Button onClick={() => { setMockSeconds(120); setMockTimerRunning(true) }}>Start 2 minutes</Button>
                      <Button onClick={() => setMockTimerRunning(false)} disabled={!mockTimerRunning}>Pause</Button>
                    </div>
                  )}
                  {sessionQuestions[interviewIndex]?.level === 'Behavioral' && (
                    <p className="star-framework"><b>STAR:</b> Situation · Task · Action (your contribution) · Result · Reflection</p>
                  )}
                  <Progress value={((interviewIndex + 1) / sessionQuestions.length) * 100} label="Interview session progress" />
                  <h3>{sessionQuestions[interviewIndex]?.question}</h3>
                  <textarea
                    value={interviewAnswer}
                    onChange={(event) => {
                      setInterviewAnswer(event.target.value)
                      if (interviewResult) setInterviewResult(null)
                    }}
                    placeholder="Structure your answer: definition, mechanics, trade-offs, example, edge cases, and production safeguards."
                    rows={9}
                  />
                  <div className="interview-actions">
                    <Button onClick={() => { setInterviewIndex((value) => Math.max(0, value - 1)); setInterviewAnswer(''); setInterviewResult(null); setAiError('') }} disabled={interviewIndex === 0}>← Previous</Button>
                    <Button variant="primary-button" onClick={evaluateInterview} disabled={evaluating || !interviewAnswer.trim()}>
                      {evaluating ? 'Evaluating…' : `Evaluate with ${aiSettings.provider === 'local-rubric' ? 'rubric' : 'AI'}`}
                    </Button>
                    <Button onClick={() => {
                      setInterviewIndex((value) => Math.min(sessionQuestions.length, value + 1))
                      setInterviewAnswer('')
                      setInterviewResult(null)
                      setMockTimerRunning(false)
                      setMockSeconds(120)
                      setAiError('')
                    }} disabled={interviewIndex >= sessionQuestions.length - 1 && !interviewResult}>
                      {interviewIndex >= sessionQuestions.length - 1 ? 'Finish session →' : 'Next question →'}
                    </Button>
                  </div>
                    </>
                  ) : (
                    <div className="interview-complete">
                      <p className="eyebrow">Session complete</p>
                      <h3>You reached the end of this question set.</h3>
                      <p>Your attempts and scores are saved in History.</p>
                      <Button variant="primary-button" onClick={() => { setInterviewIndex(0); setFollowUpQuestions([]); setInterviewAnswer(''); setInterviewResult(null) }}>Start again</Button>
                    </div>
                  )}
                </article>
                {interviewResult && (
                  <article className="assessment-card interview-feedback">
                    <p className="eyebrow">Evaluation</p>
                    <h2>{interviewResult.score}% · {interviewResult.score >= 80 ? 'Strong' : interviewResult.score >= 55 ? 'Needs improvement' : 'Revision required'}</h2>
                    <p className="evaluation-source">{interviewResult.evaluationSource}</p>
                    <div className="score-breakdown">
                      {Object.entries(interviewResult.breakdown).map(([label, value]) => (
                        <div key={label}><span>{label.replace(/([A-Z])/g, ' $1').trim()}</span><b>{value}%</b><Progress value={value} label={`${label}: ${value}%`} /></div>
                      ))}
                    </div>
                    <p>{interviewResult.explanation}</p>
                    {interviewResult.missingTerms?.length > 0 && <p><b>Review terms:</b> {interviewResult.missingTerms.join(', ')}</p>}
                    {sessionQuestions[interviewIndex]?.followUps?.length > 0 && (
                      <div className="interview-followups">
                        <b>Source follow-ups</b>
                        <ul>{sessionQuestions[interviewIndex].followUps.map((item, index) => <li key={index}>{typeof item === 'string' ? item : item.question}</li>)}</ul>
                      </div>
                    )}
                    {sessionQuestions[interviewIndex]?.redFlags && (
                      <p><b>Red flags:</b> {sessionQuestions[interviewIndex].redFlags}</p>
                    )}
                    {sessionQuestions[interviewIndex]?.followUps?.length > 0 && (
                      <Button
                        onClick={askFollowUp}
                        disabled={followUpQuestions.some((item) => item.parentIndex === interviewIndex)}
                      >
                        {followUpQuestions.some((item) => item.parentIndex === interviewIndex) ? 'Follow-up added' : 'Ask first follow-up'}
                      </Button>
                    )}
                    <details className="model-answer">
                      <summary>{currentReferenceAnswer ? 'Reveal model answer' : 'Reveal answer framework'}</summary>
                      <div className="roadmap-markdown" dangerouslySetInnerHTML={{ __html: markdownToHtml(currentReferenceAnswer || 'Use the universal structure: definition, why it matters, concrete example, and one trade-off or edge case. For design questions, clarify requirements, estimate scale, design API/data, trace request flow, address failures, and state trade-offs.') }} />
                    </details>
                  </article>
                )}
              </section>
            )}
          </section>
        </div>
        )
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
