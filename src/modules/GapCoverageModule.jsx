import { useEffect, useMemo, useState } from 'react'
import gapCoverage from '../data/gapCoverage.json'
import ModuleShell, { readStored, saveProgress, SearchInput, SegmentedTabs } from '../components/ModuleShell'
import { Button, Progress } from '../components/Shared'

function topicLab(track, topic) {
  const labs = {
    react: {
      'effect-lifecycle': { code: `useEffect(() => {\n  const controller = new AbortController()\n  fetch('/api/users', { signal: controller.signal })\n    .then(handleUsers)\n  return () => controller.abort()\n}, [])`, diagram: 'Component render -> useEffect -> subscribe/fetch -> cleanup on unmount' },
      'stale-clousure': { code: `setCount(current => current + 1)\n\n// interval remains safe:\nconst id = setInterval(() => {\n  setCount(current => current + 1)\n}, 1000)`, diagram: 'Old callback -> stale value | functional update -> latest value' },
      serverState: { code: `const users = useQuery({\n  queryKey: ['users'],\n  queryFn: () => fetch('/api/users').then(r => r.json())\n})\n\nmutation onSuccess: invalidateQueries({ queryKey: ['users'] })`, diagram: 'UI -> query key -> cache -> network -> invalidation -> refetch' },
    },
    angular: {
      'operators': { code: `search$.pipe(\n  debounceTime(300),\n  distinctUntilChanged(),\n  switchMap(term => this.api.search(term)),\n  takeUntilDestroyed(this.destroyRef)\n).subscribe(...)`, diagram: 'typing -> debounce -> switchMap -> previous HTTP cancellation -> latest response' },
      'onpush': { code: `@Component({\n  changeDetection: ChangeDetectionStrategy.OnPush,\n  template: '{{ users().length }}'\n})\nexport class UsersComponent { users = input<User[]>([]) }`, diagram: 'Immutable input/signal -> mark dirty -> OnPush check -> template' },
      'interceptors': { code: `export const authInterceptor: HttpInterceptorFn = (req, next) =>\n  next(req.clone({ setHeaders: { Authorization: \`Bearer ${token}\` } }))`, diagram: 'HTTP request -> interceptor -> auth header -> server -> response' },
    },
    aws: {
      'vpc': { code: `ALB (public subnet)\n  -> ECS tasks (private subnet)\n  -> RDS (isolated subnet)\n\nSG: ALB 443 -> ECS 3000 -> RDS 3306`, diagram: 'Internet -> ALB -> private app subnet -> private DB subnet' },
      'sqs-sns': { code: `order.created\n  -> SNS topic\n  -> SQS email\n  -> SQS fulfillment\n\nEach consumer: receive -> validate -> process -> delete (or retry/DLQ)`, diagram: 'Producer -> SNS fan-out -> queues -> workers -> DLQ' },
      'rds-multiaz': { code: `App -> primary RDS\n             <synchronous replication>\n          standby RDS\n\nRetries: verify connection; do not duplicate writes; use idempotency`, diagram: 'Primary -> standby | failover -> DNS -> primary' },
    },
    'node-advanced': {
      streams: { code: `await pipeline(\n  createReadStream('input.csv'),\n  csvTransform(),\n  createGzip(),\n  createWriteStream('input.csv.gz')\n)`, diagram: 'read stream -> transform -> gzip -> write stream; backpressure controls each stage' },
      'graceful-shutdown': { code: `process.once('SIGTERM', async () => {\n  server.close(async () => {\n    await drainJobs()\n    await db.end()\n    process.exit(0)\n  })\n})`, diagram: 'SIGTERM -> stop intake -> drain requests/jobs -> close pool -> exit' },
      'connection-pools': { code: `const pool = mysql.createPool({\n  connectionLimit: 20,\n  acquireTimeout: 5000,\n  waitForConnections: true\n})`, diagram: 'request -> pool acquire -> bounded connection -> query -> return to pool' },
    },
  }
  return labs[track]?.[topic.id] || {
    code: `// Practical lab: ${topic.title}\n// 1. State the requirement and invariants.\n// 2. Implement the smallest example.\n// 3. Add one failure, retry, timeout, or edge-case test.\n// 4. Measure before and after.`,
    diagram: `Requirement -> ${topic.title} -> failure/edge case -> observability -> trade-off`,
  }
}

export default function GapCoverageModule({ track }) {
  const curriculum = gapCoverage[track]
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
  const completed = curriculum.topics.filter((topic) => progress[`${track}:${topic.id}`]?.status === 'completed').length
  const percent = Math.round((completed / curriculum.topics.length) * 100)

  const selectTopic = (topic) => {
    setActiveId(topic.id)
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
              {lab && (
                <section className="gap-lab">
                  <p className="eyebrow">Code / architecture lab</p>
                  <div className="gap-lab-diagram" aria-label="Lab diagram">{lab.diagram}</div>
                  <pre><code>{lab.code}</code></pre>
                </section>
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
