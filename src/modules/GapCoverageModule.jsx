import { useEffect, useMemo, useState } from 'react'
import gapCoverage from '../data/gapCoverage.json'
import devopsCoverage from '../data/devopsCoverage'
import ModuleShell, { readStored, saveProgress, SearchInput, SegmentedTabs } from '../components/ModuleShell'
import { Button, Progress } from '../components/Shared'
import { topicLab } from '../utils/gapLabs'
import { getDeepStudy } from '../utils/deepStudy'

export default function GapCoverageModule({ track }) {
  const curriculum = track === 'devops' ? devopsCoverage : gapCoverage[track]
  const [search, setSearch] = useState('')
  const [activeId, setActiveId] = useState(() => window.location.hash.split('/')[1] || curriculum.topics[0]?.id)
  const [progress, setProgress] = useState(() => readStored('devforge-gap-progress', {}))
  const [mode, setMode] = useState('lesson')

  useEffect(() => {
    const syncTopic = () => {
      const nextId = window.location.hash.split('/')[1]
      if (nextId && curriculum.topics.some((topic) => topic.id === nextId)) setActiveId(nextId)
    }
    window.addEventListener('hashchange', syncTopic)
    return () => window.removeEventListener('hashchange', syncTopic)
  }, [curriculum])

  const visibleTopics = useMemo(() => {
    const needle = search.trim().toLowerCase()
    if (!needle) return curriculum.topics
    return curriculum.topics.filter((topic) =>
      `${topic.title} ${topic.summary} ${topic.answer} ${topic.practice}`.toLowerCase().includes(needle)
    )
  }, [search, curriculum])

  const active = search.trim()
    ? visibleTopics.find((topic) => topic.id === activeId) || visibleTopics[0] || null
    : visibleTopics.find((topic) => topic.id === activeId) || visibleTopics[0] || null
  const lab = active ? topicLab(track, active) : null
  const deepStudy = active ? getDeepStudy(track, active) : null
  const completed = curriculum.topics.filter((topic) => progress[`${track}:${topic.id}`]?.status === 'completed').length
  const percent = Math.round((completed / curriculum.topics.length) * 100)

  const selectTopic = (topic) => {
    setActiveId(topic.id)
    window.history.replaceState(null, '', `/${track}`)
    window.location.hash = `${track}/${topic.id}`
  }

  const markTopic = (status) => {
    const next = {
      ...progress,
      [`${track}:${active.id}`]: {
        track,
        topicId: active.id,
        status,
        updatedAt: new Date().toISOString(),
      },
    }
    setProgress(next)
    localStorage.setItem('devforge-gap-progress', JSON.stringify(next))
    saveProgress()
  }

  return (
    <ModuleShell
      eyebrow="Interview gap coverage"
      title={curriculum.title}
      description="Study concise senior-level answers, avoid common traps, and practice a real explanation for every topic."
      icon="code"
      stats={[
        { value: curriculum.topics.length, label: 'topics' },
        { value: completed, label: 'completed' },
        { value: `${percent}%`, label: 'mastery' },
      ]}
      actions={
        <div className="module-toolbar">
          <SegmentedTabs
            items={[
              { id: 'lesson', label: 'Lesson + lab' },
              { id: 'cheatsheet', label: 'Cheat sheet' },
            ]}
            value={mode}
            onChange={setMode}
            label={`${curriculum.title} learning mode`}
          />
          <SearchInput value={search} onChange={setSearch} placeholder={`Search ${track} topics`} />
        </div>
      }
    >
      {mode === 'cheatsheet' ? (
        <section className="gap-cheatsheet">
          <div className="assessment-bank-intro">
            <p className="eyebrow">One-page memory guide</p>
            <h2>{curriculum.title} cheat sheet</h2>
            <p>Use each row as a 20-second answer: concept, model answer, and interview trap.</p>
          </div>
          <div className="gap-cheatsheet-grid">
            {curriculum.topics
              .filter((topic) => !search.trim() || `${topic.title} ${topic.summary} ${topic.answer} ${topic.mistakes}`.toLowerCase().includes(search.trim().toLowerCase()))
              .map((topic) => (
                <article className="gap-cheatsheet-card" key={topic.id}>
                  <button type="button" onClick={() => { setMode('lesson'); selectTopic(topic) }}>
                    <p className="eyebrow">{topic.title}</p>
                    <b>{topic.summary}</b>
                  </button>
                  <p><span>Remember:</span> {topic.answer}</p>
                  <p className="gap-cheatsheet-trap"><span>Trap:</span> {topic.mistakes}</p>
                </article>
              ))}
            {search.trim() && !curriculum.topics.some((topic) => `${topic.title} ${topic.summary} ${topic.answer} ${topic.mistakes}`.toLowerCase().includes(search.trim().toLowerCase())) && (
              <div className="empty-state"><b>No cheat-sheet entries match "{search.trim()}".</b><small>Clear search or try another concept.</small></div>
            )}
          </div>
        </section>
      ) : (
      <div className="roadmap-workspace gap-coverage-workspace">
        <aside className="roadmap-phase-list">
          <div className="roadmap-list-heading"><span>{curriculum.title}</span><small>{percent}%</small></div>
          {visibleTopics.map((topic, index) => (
            <button type="button" className={topic.id === active?.id ? 'active' : ''} key={topic.id} onClick={() => selectTopic(topic)}>
              <span>{String(index + 1).padStart(2, '0')}</span>
              <b>{topic.title}</b>
              {progress[`${track}:${topic.id}`]?.status === 'completed' && <i>✓</i>}
            </button>
          ))}
          {!visibleTopics.length && <p className="empty-sidebar">No topics match "{search.trim()}". Clear search to continue.</p>}
        </aside>

        {active && (
          <section className="roadmap-content">
            <article className="lesson-card large roadmap-lesson gap-coverage-card">
              <div className="card-toolbar">
                <span className="lesson-type">{track.replace('-', ' ')}</span>
                <span>Updated 2027-01-01 · {percent}% track mastery</span>
              </div>
              <h2>{active.title}</h2>
              <Progress value={progress[`${track}:${active.id}`]?.status === 'completed' ? 100 : 0} label="Topic completion" />

              <div className="gap-answer-block">
                <p className="eyebrow">Plain-English summary</p>
                <p>{active.summary}</p>
              </div>
              <div className="gap-answer-block">
                <p className="eyebrow">Say this in an interview</p>
                <p>{active.answer}</p>
              </div>
              <div className="gap-answer-block gap-trap">
                <p className="eyebrow">Common trap</p>
                <p>{active.mistakes}</p>
              </div>
              <div className="gap-answer-block gap-practice">
                <p className="eyebrow">Practice prompt</p>
                <p>{active.practice}</p>
              </div>
              {lab && (
                <section className="gap-lab">
                  <p className="eyebrow">Code / architecture lab</p>
                  <div className="gap-lab-diagram" aria-label="Lab diagram">{lab.diagram}</div>
                  {lab.code
                    ? <pre><code>{lab.code}</code></pre>
                    : <p className="gap-practice-prompt">Implement the practice prompt above, then add a test for the common trap and one failure case.</p>}
                </section>
              )}
              {deepStudy && (
                <details className="gap-deep-study">
                  <summary>Deep study: mechanics, comparison, worked example, follow-ups</summary>
                  <section>
                    <h3>Mechanics and execution model</h3>
                    {deepStudy.mechanics.split('\n\n').map((paragraph, index) => <p key={index}>{paragraph}</p>)}
                  </section>
                  <section>
                    <h3>Compare the approaches</h3>
                    <div className="gap-deep-comparisons">
                      {deepStudy.comparison.map(([label, explanation]) => (
                        <article key={label}><b>{label}</b><p>{explanation}</p></article>
                      ))}
                    </div>
                  </section>
                  <section>
                    <h3>Worked example</h3>
                    {lab?.code && <pre><code>{lab.code}</code></pre>}
                    <p>{deepStudy.walkthrough}</p>
                  </section>
                  <section>
                    <h3>Senior follow-ups</h3>
                    {deepStudy.followUps.map(([question, answer]) => (
                      <article className="gap-deep-followup" key={question}>
                        <h4>{question}</h4>
                        <p>{answer}</p>
                      </article>
                    ))}
                  </section>
                </details>
              )}

              <div className="complete-row">
                <span>{progress[`${track}:${active.id}`]?.status === 'completed' ? 'Topic completed' : 'Mark progress for this topic'}</span>
                <div className="roadmap-actions">
                  {progress[`${track}:${active.id}`]?.status !== 'completed' && <Button onClick={() => markTopic('in_progress')}>In progress</Button>}
                  <Button variant="primary-button" onClick={() => markTopic(progress[`${track}:${active.id}`]?.status === 'completed' ? 'in_progress' : 'completed')}>
                    {progress[`${track}:${active.id}`]?.status === 'completed' ? 'Reopen topic' : 'Mark complete'}
                  </Button>
                </div>
              </div>
            </article>
          </section>
        )}
      </div>
      )}
    </ModuleShell>
  )
}
