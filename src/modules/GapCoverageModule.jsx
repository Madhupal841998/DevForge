import { useEffect, useMemo, useState } from 'react'
import gapCoverage from '../data/gapCoverage.json'
import ModuleShell, { readStored, saveProgress, SearchInput } from '../components/ModuleShell'
import { Button, Progress } from '../components/Shared'

export default function GapCoverageModule({ track }) {
  const curriculum = gapCoverage[track]
  const [search, setSearch] = useState('')
  const [activeId, setActiveId] = useState(() => window.location.hash.split('/')[1] || curriculum.topics[0]?.id)
  const [progress, setProgress] = useState(() => readStored('devforge-gap-progress', {}))
  const [seconds, setSeconds] = useState(90)
  const [running, setRunning] = useState(false)

  useEffect(() => {
    if (!running) return undefined
    if (seconds <= 0) {
      setRunning(false)
      return undefined
    }
    const timeout = window.setTimeout(() => setSeconds((value) => value - 1), 1000)
    return () => window.clearTimeout(timeout)
  }, [running, seconds])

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

  const active = visibleTopics.find((topic) => topic.id === activeId) || visibleTopics[0] || curriculum.topics[0]
  const completed = curriculum.topics.filter((topic) => progress[`${track}:${topic.id}`]?.status === 'completed').length
  const percent = Math.round((completed / curriculum.topics.length) * 100)

  const selectTopic = (topic) => {
    setActiveId(topic.id)
    setSeconds(90)
    setRunning(false)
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
          <SearchInput value={search} onChange={setSearch} placeholder={`Search ${track} topics`} />
        </div>
      }
    >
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
        </aside>

        {active && (
          <section className="roadmap-content">
            <article className="lesson-card large roadmap-lesson gap-coverage-card">
              <div className="card-toolbar">
                <span className="lesson-type">{track.replace('-', ' ')}</span>
                <span>Updated 2026-12-25 · {percent}% track mastery</span>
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

              {track === 'interview-prep' && (
                <div className="gap-timer">
                  <div><strong>{seconds}s</strong><span>Say it out loud</span></div>
                  <Button onClick={() => { setSeconds(90); setRunning(true) }}>Start 90 seconds</Button>
                  <Button onClick={() => setRunning(false)} disabled={!running}>Stop</Button>
                </div>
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
    </ModuleShell>
  )
}
