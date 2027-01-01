import { useMemo, useState } from 'react'
import coding from '../data/coding.json'
import { Button, Card, Icon } from '../components/Shared'
import ModuleShell, { readStored, saveProgress, SearchInput, SegmentedTabs } from '../components/ModuleShell'
import { useSandboxRunner } from '../components/SandboxRunner'
import { LearningPath, PatternLibrary, QuickQuiz } from './CodingCurriculum'

const modes = [
  { id: 'challenges', label: 'Challenges' },
  { id: 'learning', label: 'Learning path' },
  { id: 'patterns', label: 'Patterns' },
  { id: 'quiz', label: 'Quiz' },
]

const challengeTabs = [
  { id: 'All', label: 'All' },
  { id: 'DSA', label: 'Coding' },
  { id: 'HLD', label: 'System design' },
  { id: 'LLD', label: 'Object design' },
  { id: 'Saved', label: 'Saved' },
]

const challenges = [...new Map([
  ...coding.D,
  ...coding.P,
  ...coding.L,
  ...coding.H,
  ...coding.Q,
  ...coding.T.flatMap((lesson) => lesson[2]),
].map((item) => [item[2], item])).values()]

function completeChallenge(title) {
  const solved = readStored('dc-sv', {})
  localStorage.setItem('dc-sv', JSON.stringify({ ...solved, [title]: true }))
  saveProgress()
}

function CodingModule() {
  const [mode, setMode] = useState('challenges')
  const [category, setCategory] = useState('All')
  const [difficulty, setDifficulty] = useState('Medium')
  const [search, setSearch] = useState('')
  const [activeTitle, setActiveTitle] = useState(challenges[0]?.[2])
  const [solved, setSolved] = useState(() => readStored('dc-sv', {}))
  const [completedLessons, setCompletedLessons] = useState(() => readStored('devforge-coding-lessons', []))
  const [bookmarks, setBookmarks] = useState(() => readStored('devforge-bookmarks', []))
  const [code, setCode] = useState(() => coding.RUN[challenges[0]?.[2]]?.[1] || '')
  const [showHint, setShowHint] = useState(false)
  const [showSolution, setShowSolution] = useState(false)
  const [results, setResults] = useState(null)
  const [running, setRunning] = useState(false)
  const runner = useSandboxRunner()

  const visible = useMemo(() => challenges.filter((item) => {
    const categoryMatches = category === 'All' || (category === 'Saved' ? bookmarks.includes(item[2]) : item[0] === category)
    const difficultyMatches = difficulty === 'All' || item[1] === difficulty
    const query = search.trim().toLowerCase()
    const searchMatches = !query || `${item[2]} ${item[3]} ${item[0]}`.toLowerCase().includes(query)
    return categoryMatches && difficultyMatches && searchMatches
  }), [category, difficulty, search, bookmarks])

  const active = visible.find((item) => item[2] === activeTitle) || visible[0]
  const runData = active ? coding.RUN[active[2]] : null
  const toggleBookmark = (title) => {
    const next = bookmarks.includes(title) ? bookmarks.filter((item) => item !== title) : [...bookmarks, title]
    setBookmarks(next)
    localStorage.setItem('devforge-bookmarks', JSON.stringify(next))
  }

  const markComplete = (title) => {
    completeChallenge(title)
    const next = { ...readStored('dc-sv', {}), [title]: true }
    setSolved(next)
  }

  const startChallenge = (item) => {
    setMode('challenges')
    setActiveTitle(item[2])
    const starter = coding.RUN[item[2]]?.[1]
    setCode(starter || '')
    setResults(null)
    setShowHint(false)
    setShowSolution(false)
  }

  const practiceFromLearning = (item) => {
    setCategory('All')
    setDifficulty('All')
    setSearch('')
    startChallenge(item)
  }

  const completeLesson = (lessonIndex) => {
    const next = completedLessons.includes(lessonIndex) ? completedLessons : [...completedLessons, lessonIndex]
    setCompletedLessons(next)
    localStorage.setItem('devforge-coding-lessons', JSON.stringify(next))
    saveProgress()
  }

  const runTests = async () => {
    if (!active || !runData) return
    setRunning(true)
    setResults(null)
    try {
      const output = await runner.run(runData[0], code, runData[2])
      setResults(output)
      if (output.length > 0 && output.every((item) => item.passed)) markComplete(active[2])
    } catch (error) {
      setResults({ error: error.message })
    } finally {
      setRunning(false)
    }
  }

  const snippet = active?.[5]?.match(/Code:\s*([\s\S]*)$/)?.[1]?.trim()
  const approach = active?.[5]?.split(/Code:\s*/)[0]?.trim() || ''
  const pattern = approach.match(/Pattern:\s*([^.]+)/i)?.[1]
  const referenceCode = active?.[2] === 'Parking Lot'
    ? `class ParkingLot {\n  constructor(levels) { this.levels = levels }\n\n  park(vehicle) {\n    for (const level of this.levels) {\n      const spot = level.findSpot(vehicle.size)\n      if (spot) {\n        spot.assign(vehicle)\n        return { ticketId: crypto.randomUUID(), spot }\n      }\n    }\n    throw new Error('Parking lot is full')\n  }\n\n  leave(ticket) {\n    ticket.spot.release()\n    return calculateFee(ticket.entryTime, Date.now())\n  }\n}`
    : null

  return (
    <ModuleShell
      eyebrow="Daily practice"
      title="Coding challenges"
      description="Build your problem-solving skills with daily practice, clear hints, and focused learning paths."
      icon="code"
      stats={[
        { value: challenges.length, label: 'challenges' },
        { value: coding.T.length, label: 'guided units' },
        { value: coding.PATS.length, label: 'patterns' },
        { value: coding.M.length, label: 'quiz questions' },
        { value: Object.keys(solved).length + completedLessons.length, label: 'completed' },
        { value: bookmarks.length, label: 'saved' },
      ]}
      actions={
        <div className="module-toolbar">
          <SegmentedTabs items={modes} value={mode} onChange={setMode} label="Coding learning mode" />
          {mode === 'challenges' && <>
            <SegmentedTabs items={challengeTabs} value={category} onChange={setCategory} label="Challenge category" />
            <label className="filter-select">
              <span className="sr-only">Difficulty</span>
              <select value={difficulty} onChange={(event) => setDifficulty(event.target.value)}>
                {['All', 'Easy', 'Medium', 'Hard'].map((level) => <option key={level}>{level}</option>)}
              </select>
            </label>
            <SearchInput value={search} onChange={setSearch} placeholder="Find a challenge" />
          </>}
        </div>
      }
    >
      {mode === 'learning' && (
        <LearningPath
          lessons={coding.T}
          completed={completedLessons}
          onComplete={completeLesson}
          bookmarks={bookmarks}
          onBookmark={toggleBookmark}
          onPractice={practiceFromLearning}
        />
      )}
      {mode === 'patterns' && <PatternLibrary patterns={coding.PATS} bookmarks={bookmarks} onBookmark={toggleBookmark} />}
      {mode === 'quiz' && <QuickQuiz questions={coding.M} />}
      {mode === 'challenges' && !active && <div className="empty-state"><Icon name="search" /><b>No challenges match those filters.</b><span>Try a different search or difficulty.</span></div>}
      {mode === 'challenges' && active && <>
      <div className="challenge-layout">
        <aside className="challenge-list" aria-label="Challenge list">
          <div className="challenge-list-heading"><span>{visible.length} challenges</span><span>{visible.filter((item) => solved[item[2]]).length} done</span></div>
          {visible.map((item, index) => (
            <button
              type="button"
              key={item[2]}
              className={`challenge-item ${active[2] === item[2] ? 'active' : ''}`}
              onClick={() => startChallenge(item)}
            >
              <span className="challenge-number">{solved[item[2]] ? '✓' : String(index + 1).padStart(2, '0')}</span>
              <span className="challenge-item-copy"><b>{item[2]}</b><small>{item[0]} · {item[1]}</small></span>
              {bookmarks.includes(item[2]) && <Icon name="bookmark" size={15} />}
            </button>
          ))}
        </aside>

        <section className="coding-workspace">
          <article className="prompt-card">
            <div className="card-toolbar">
              <span className={`difficulty ${active[1].toLowerCase()}`}>{active[1]}</span>
              <button
                type="button"
                className={`bookmark ${bookmarks.includes(active[2]) ? 'saved' : ''}`}
                onClick={() => toggleBookmark(active[2])}
                aria-label={bookmarks.includes(active[2]) ? 'Remove bookmark' : 'Bookmark challenge'}
              >
                <Icon name="bookmark" size={17} />
              </button>
            </div>
            <p className="eyebrow">{active[0]} practice</p>
            <h2>{active[2]}</h2>
            <p>{active[3]}</p>
            {runData?.[2]?.length > 0 && (
              <details className="challenge-tests">
                <summary>Examples & test cases <span>{runData[2].length} cases</span></summary>
                <div className="test-list">
                  {runData[2].map(([args, expected], index) => (
                    <code key={index}>Input: {JSON.stringify(args)} <span>→</span> {JSON.stringify(expected)}</code>
                  ))}
                </div>
              </details>
            )}
            {runData && (
              <details className="challenge-study">
                <summary>Guided problem walkthrough</summary>
                <section>
                  <h3>1. State the contract</h3>
                  <p>{active[3]}</p>
                  <p>Identify valid input sizes, duplicates, ordering requirements, and what to return when no answer exists before choosing a data structure.</p>
                </section>
                <section>
                  <h3>2. Work from a small example</h3>
                  {runData[2]?.slice(0, 2).map(([args, expected], index) => (
                    <p key={index}><b>Example {index + 1}:</b> Input {JSON.stringify(args)} should produce {JSON.stringify(expected)}. Trace how the candidate state changes after each item.</p>
                  ))}
                  <p><b>Guiding question:</b> {active[4]}</p>
                </section>
                <section>
                  <h3>3. Choose and justify the approach</h3>
                  {pattern && <p><b>Pattern:</b> {pattern}</p>}
                  <p>{approach.replace(/^Pattern:\s*[^.]+\.\s*/i, '')}</p>
                  <p>For each loop or recursive step, name what has already been processed and why discarding or retaining a candidate cannot lose a valid answer.</p>
                </section>
                <section>
                  <h3>4. Verify cost and edge cases</h3>
                  <p>Read the time/space bounds in the approach above and connect them to the operations used: loop iterations, sorting, hash lookups, recursion depth, and stored state.</p>
                  <p>Run the supplied tests, then add a minimum-size input, a repeated-value or boundary case, and a case where no valid result exists when the contract allows it.</p>
                </section>
              </details>
            )}
            {active[4] && (
              <div className="hint-actions">
                <Button onClick={() => setShowHint(!showHint)}>{showHint ? 'Hide hint' : 'Show hint'}</Button>
                <Button onClick={() => setShowSolution(!showSolution)}>{showSolution ? 'Hide approach' : 'View approach'}</Button>
              </div>
            )}
            {showHint && <div className="insight"><b>Hint</b><p>{active[4]}</p></div>}
            {showSolution && <div className="insight"><b>Approach</b><p>{active[5]}</p>{snippet && <pre className="code-sample"><code>{snippet}</code></pre>}</div>}
            {!runData && !solved[active[2]] && (
              <div className="review-callout">
                <b>Design exercise</b>
                <p>Think through the requirements, trade-offs, and approach before revealing the reference solution.</p>
                <Button onClick={() => setShowSolution(!showSolution)}>{showSolution ? 'Hide solution' : 'Reveal solution'}</Button>
                {showSolution && <p className="solution-copy">{active[5]}</p>}
                {showSolution && referenceCode && <pre className="code-sample"><code>{referenceCode}</code></pre>}
              </div>
            )}
            {!runData && solved[active[2]] && <div className="insight"><b>Completed</b><p>This exercise is in your learning history.</p></div>}
            {!runData && (
              <Button variant="primary-button" className="review-done" onClick={() => markComplete(active[2])}>
                {solved[active[2]] ? 'Completed' : 'Mark exercise complete'} <span>✓</span>
              </Button>
            )}
          </article>

          {runData ? (
            <section className="editor-card">
              <div className="editor-bar"><span><i /><i /><i /></span><b>JavaScript</b><span>{runner.ready ? 'Sandbox ready' : 'Preparing sandbox'}</span></div>
              <label className="sr-only" htmlFor="coding-editor">Challenge solution</label>
              <textarea id="coding-editor" spellCheck="false" value={code} onChange={(event) => setCode(event.target.value)} />
              <div className="editor-actions">
                <Button variant="primary-button" onClick={runTests} disabled={running || !runner.ready}>
                  {running ? 'Running…' : 'Run tests'} <span>▶</span>
                </Button>
                <Button onClick={() => { setCode(runData[1]); setResults(null) }}>Reset code</Button>
                {solved[active[2]] && <span className="completion-label">✓ Solved</span>}
              </div>
              {results && (
                <div className={`run-output ${!results.error && results.every((item) => item.passed) ? 'success' : ''}`} role="status">
                  {results.error
                    ? <p>{results.error}</p>
                    : <>
                        <b>{results.every((item) => item.passed) ? `All ${results.length} tests passed` : `${results.filter((item) => item.passed).length} of ${results.length} tests passed`}</b>
                        {results.map((item) => (
                          <div key={item.index} className={`test-result ${item.passed ? 'passed' : 'failed'}`}>
                            <span>{item.passed ? '✓' : '×'} Test {item.index + 1}</span>
                            {!item.passed && <code>{item.error || `Expected ${JSON.stringify(item.expected)}, received ${JSON.stringify(item.actual)}`}</code>}
                          </div>
                        ))}
                      </>
                  }
                </div>
              )}
            </section>
          ) : (
            <Card className="pattern-card">
              <p className="eyebrow">Learning note</p>
              <h3>Make the reasoning explicit</h3>
              <p>Write down the core entities, the behavior that changes, and the edge cases before choosing a design.</p>
              <Button onClick={() => setShowHint(!showHint)}>{showHint ? 'Hide guiding question' : 'Show guiding question'}</Button>
              {showHint && <div className="insight"><p>{active[4]}</p></div>}
            </Card>
          )}
        </section>
      </div>
      </>}
      {runner.frame}
    </ModuleShell>
  )
}

export default CodingModule
