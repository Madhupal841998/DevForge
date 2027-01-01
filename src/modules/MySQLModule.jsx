import { useEffect, useMemo, useRef, useState } from 'react'
import initSqlJs from 'sql.js'
import sqlWasmUrl from 'sql.js/dist/sql-wasm.wasm?url'
import mysql from '../data/mysql.json'
import mysqlDeepDives from '../data/mysqlDeepDive'
import { Button, Icon } from '../components/Shared'
import ModuleShell, { readStored, saveProgress, SearchInput, SegmentedTabs } from '../components/ModuleShell'
import sanitizeMarkup from '../utils/sanitizeMarkup'
import { getLogicalExecutionStages, maskSqlStringsAndComments, splitSqlStatements } from '../utils/sql'
import { loadPracticeDatabase, savePracticeDatabase } from '../utils/practiceDatabaseStorage'

const moduleTabs = [
  { id: 'learn', label: 'Learn' },
  { id: 'playground', label: 'SQL playground' },
  { id: 'challenges', label: 'Challenges' },
]

const quoteIdentifier = (value) => `"${String(value).replace(/"/g, '""')}"`

function createDatabase(SQL, dataset) {
  const db = new SQL.Database()
  Object.entries(mysql.SETS[dataset]).forEach(([tableName, table]) => {
    const columns = table.cols.map(quoteIdentifier)
    db.run(`CREATE TABLE ${quoteIdentifier(tableName)} (${columns.join(', ')})`)
    if (!table.rows.length) return
    const placeholders = table.cols.map(() => '?').join(', ')
    const statement = db.prepare(`INSERT INTO ${quoteIdentifier(tableName)} VALUES (${placeholders})`)
    table.rows.forEach((row) => statement.run(table.cols.map((column) => row[column] ?? null)))
    statement.free()
  })
  db.create_function('NOW', () => new Date().toISOString().replace('T', ' ').slice(0, 19))
  db.create_function('CURDATE', () => new Date().toISOString().slice(0, 10))
  db.create_function('DATEDIFF', (first, second) => Math.round((Date.parse(first) - Date.parse(second)) / 864e5))
  db.create_function('CONCAT', (...values) => values.some((value) => value == null) ? null : values.join(''))
  db.create_function('CONCAT_WS', (separator, ...values) => values.filter((value) => value != null).join(separator))
  db.create_function('YEAR', (value) => Number(String(value).slice(0, 4)))
  db.create_function('MONTH', (value) => Number(String(value).slice(5, 7)))
  db.create_function('DAY', (value) => Number(String(value).slice(8, 10)))
  db.create_function('LEFT', (value, length) => String(value).slice(0, length))
  db.create_function('RIGHT', (value, length) => String(value).slice(-length))
  db.create_function('DATE_FORMAT', (value, format) => {
    const date = new Date(value)
    if (Number.isNaN(date.getTime())) return null
    const pad = (part) => String(part).padStart(2, '0')
    return String(format)
      .replace(/%Y/g, String(date.getFullYear()))
      .replace(/%m/g, pad(date.getMonth() + 1))
      .replace(/%d/g, pad(date.getDate()))
  })
  return db
}

function runSql(db, query) {
  const results = splitSqlStatements(query).flatMap((statement) => db.exec(statement))
  return {
    results: results.map((result) => ({ columns: result.columns, rows: result.values })),
    affected: db.getRowsModified(),
  }
}

function runBrowserPlayground(db, query) {
  const statements = splitSqlStatements(query)
  if (!statements.length) throw new Error('Enter a SQL statement to run.')
  return {
    statements: statements.map((statement) => ({
      statement,
      results: db.exec(statement).map((result) => ({ columns: result.columns, rows: result.values })),
      affectedRows: /^\s*(INSERT|UPDATE|DELETE|REPLACE)\b/i.test(maskSqlStringsAndComments(statement)) ? db.getRowsModified() : 0,
    })),
  }
}

function datasetForQuery(query, fallback) {
  const knownTables = new Set(Object.values(mysql.SETS).flatMap((tables) => Object.keys(tables)))
  const references = [...query.matchAll(/\b(?:FROM|JOIN|UPDATE|INTO)\s+[`"]?([A-Za-z_][\w]*)/gi)]
    .map((match) => match[1].toLowerCase())
    .filter((name) => knownTables.has(name))
  const required = [...new Set(references)]
  return Object.keys(mysql.SETS).find((key) => required.length > 0 && required.every((name) => Object.keys(mysql.SETS[key]).some((table) => table.toLowerCase() === name))) || fallback
}

function sameRows(actual, expected, ordered) {
  const convert = (rows) => rows.map((row) => JSON.stringify(row.map((value) => typeof value === 'number' ? Number(value.toFixed(5)) : value)))
  const left = convert(actual)
  const right = convert(expected)
  if (!ordered) {
    left.sort()
    right.sort()
  }
  return JSON.stringify(left) === JSON.stringify(right)
}

function ResultTable({ result }) {
  if (!result) return null
  return (
    <div className="result-card">
      <div className="result-heading"><b>Query result</b><span>{result.rows.length} rows</span></div>
      <div className="table-wrap">
        <table>
          <thead><tr>{result.columns.map((column, index) => <th key={`${column}-${index}`}>{column}</th>)}</tr></thead>
          <tbody>
            {result.rows.map((row, rowIndex) => (
              <tr key={rowIndex}>{row.map((value, index) => <td key={index}>{value == null ? <span className="null-value">NULL</span> : String(value)}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>
      {!result.rows.length && <p className="table-empty">The query returned no rows.</p>}
    </div>
  )
}

function ExecutionOrder({ execution }) {
  const selectStatements = execution.statements.filter(({ statement }) => /^\s*(SELECT|WITH)\b/i.test(maskSqlStringsAndComments(statement)))
  if (!selectStatements.length) return null

  return (
    <details className="execution-order">
      <summary>Understand query execution</summary>
      {selectStatements.map((item, index) => (
        <section className="execution-statement" key={`${item.statement}-${index}`}>
          <b>Statement {index + 1}: logical SQL order</b>
          <ol>{getLogicalExecutionStages(item.statement).map(({ label, used }) => <li className={used ? 'used' : ''} key={label}>{label}<span>{used ? 'used' : 'not used'}</span></li>)}</ol>
          <p>Logical order explains how SQL is understood; it is not the optimizer's physical execution order.</p>
          <p className="muted">This browser-only workspace uses SQLite through sql.js. MySQL-specific syntax and optimizer behavior are not emulated.</p>
        </section>
      ))}
    </details>
  )
}

function QueryExecution({ execution }) {
  return (
    <div className="query-execution">
      {execution.statements.map((statement, index) => (
        <section className="executed-statement" key={`${statement.statement}-${index}`}>
          <div className="result-heading"><b>Statement {index + 1}</b><span>{statement.affectedRows ? `${statement.affectedRows} rows affected` : statement.results.length ? 'Result set' : 'Completed'}</span></div>
          <pre className="executed-sql">{statement.statement}</pre>
          {statement.results.map((result, resultIndex) => <ResultTable key={resultIndex} result={result} />)}
          {!statement.results.length && <p className="statement-status">Statement completed · {statement.affectedRows || 0} rows affected.</p>}
        </section>
      ))}
      <ExecutionOrder execution={execution} />
    </div>
  )
}

function JoinVisualizer({ onRunQuery }) {
  const [joinType, setJoinType] = useState('INNER')
  const employees = mysql.SETS.hr.employees.rows
  const departments = mysql.SETS.hr.departments.rows
  const rows = []

  employees.forEach((employee) => {
    const matches = departments.filter((department) => department.id === employee.dept_id)
    if (matches.length) matches.forEach((department) => rows.push({ left: employee.name, right: department.name, kind: 'match' }))
    else if (joinType === 'LEFT' || joinType === 'FULL') rows.push({ left: employee.name, right: null, kind: 'left-only' })
  })

  if (joinType === 'RIGHT' || joinType === 'FULL') {
    departments.forEach((department) => {
      if (!employees.some((employee) => employee.dept_id === department.id)) {
        rows.push({ left: null, right: department.name, kind: 'right-only' })
      }
    })
  }
  if (joinType === 'CROSS') {
    rows.length = 0
    employees.forEach((employee) => departments.forEach((department) => rows.push({ left: employee.name, right: department.name, kind: 'match' })))
  }

  const sampleQueries = {
    INNER: 'SELECT e.name AS employee, d.name AS department FROM employees e JOIN departments d ON e.dept_id = d.id',
    LEFT: 'SELECT e.name AS employee, d.name AS department FROM employees e LEFT JOIN departments d ON e.dept_id = d.id',
    RIGHT: 'SELECT e.name AS employee, d.name AS department FROM employees e RIGHT JOIN departments d ON e.dept_id = d.id',
    FULL: 'SELECT e.name AS employee, d.name AS department FROM employees e LEFT JOIN departments d ON e.dept_id = d.id UNION SELECT e.name, d.name FROM employees e RIGHT JOIN departments d ON e.dept_id = d.id',
    CROSS: 'SELECT e.name AS employee, d.name AS department FROM employees e CROSS JOIN departments d',
  }

  return (
    <section className="join-visualizer">
      <div className="assessment-heading"><span className="eyebrow">Interactive join visualizer</span><span>{rows.length} result rows</span></div>
      <p>Green rows are matches, blue rows exist only on the left, and orange rows exist only on the right.</p>
      <div className="join-type-buttons" role="group" aria-label="Choose a join type">
        {Object.keys(sampleQueries).map((type) => <button type="button" className={joinType === type ? 'active' : ''} aria-pressed={joinType === type} key={type} onClick={() => setJoinType(type)}>{type}</button>)}
      </div>
      <div className="join-venn" aria-hidden="true"><span>employees</span><span>departments</span></div>
      <div className="join-result-rows" aria-live="polite">
        {rows.slice(0, 14).map((row, index) => <div className={`join-result-row ${row.kind}`} key={`${row.left}-${row.right}-${index}`}><span>{row.left || 'NULL'}</span><b>↔</b><span>{row.right || 'NULL'}</span></div>)}
        {rows.length > 14 && <p>+{rows.length - 14} more rows</p>}
      </div>
      <p className="muted">{joinType === 'FULL' ? 'MySQL has no native FULL OUTER JOIN. This sample uses LEFT JOIN UNION RIGHT JOIN.' : 'Try this join against the HR sample tables in the playground.'}</p>
      <Button variant="primary-button" onClick={() => onRunQuery(sampleQueries[joinType])}>Run this join in Playground</Button>
    </section>
  )
}

function MySQLModule() {
  const [tab, setTab] = useState('learn')
  const [SQL, setSQL] = useState(null)
  const [engineError, setEngineError] = useState('')
  const [dataset, setDataset] = useState(() => readStored('devforge-sql-dataset', 'hr'))
  const [database, setDatabase] = useState(null)
  const [databaseDataset, setDatabaseDataset] = useState(null)
  const databaseRef = useRef(null)
  const [search, setSearch] = useState('')
  const [lessonIndex, setLessonIndex] = useState(mysql.C.findIndex((item) => item.s === 'learn'))
  const [challengeLevel, setChallengeLevel] = useState('All')
  const [challengeSearch, setChallengeSearch] = useState('')
  const [challengeIndex, setChallengeIndex] = useState(0)
  const [challengeQuery, setChallengeQuery] = useState('')
  const [answer, setAnswer] = useState('')
  const [showSolution, setShowSolution] = useState(false)
  const [challengeFeedback, setChallengeFeedback] = useState(null)
  const [query, setQuery] = useState(() => readStored('devforge-sql-draft', 'SELECT name, city, salary FROM employees WHERE salary > 80000 ORDER BY salary DESC'))
  const [queryExecution, setQueryExecution] = useState(null)
  const [queryError, setQueryError] = useState('')
  const [queryFailed, setQueryFailed] = useState(false)
  const [queryRunning, setQueryRunning] = useState(false)
  const [savedQueries, setSavedQueries] = useState(() => readStored('devforge-sql-saved', []))
  const [queryHistory, setQueryHistory] = useState(() => readStored('devforge-sql-history', []))
  const [progress, setProgress] = useState(() => readStored('prog', {}))
  const [lessonsDone, setLessonsDone] = useState(() => readStored('devforge-mysql-lessons', []))
  const [bookmarks, setBookmarks] = useState(() => readStored('devforge-bookmarks', []))

  useEffect(() => {
    let active = true
    initSqlJs({ locateFile: () => sqlWasmUrl })
      .then((engine) => { if (active) setSQL(() => engine) })
      .catch((error) => { if (active) setEngineError(`SQL engine could not start: ${error.message}`) })
    return () => { active = false }
  }, [])

  useEffect(() => {
    localStorage.setItem('devforge-sql-dataset', JSON.stringify(dataset))
  }, [dataset])

  useEffect(() => {
    localStorage.setItem('devforge-sql-draft', JSON.stringify(query))
  }, [query])

  useEffect(() => {
    if (!SQL) return undefined
    let active = true
    let currentDatabase = null
    setDatabase(null)
    setDatabaseDataset(null)
    setEngineError('')
    loadPracticeDatabase(dataset)
      .then((bytes) => {
        if (!active) return
        currentDatabase = bytes ? new SQL.Database(bytes) : createDatabase(SQL, dataset)
        databaseRef.current = currentDatabase
        setDatabase(currentDatabase)
        setDatabaseDataset(dataset)
      })
      .catch((error) => {
        if (active) setEngineError(`Browser SQL storage could not be opened: ${error.message}`)
      })
    return () => {
      active = false
      if (currentDatabase) {
        currentDatabase.close()
        if (databaseRef.current === currentDatabase) databaseRef.current = null
      }
    }
  }, [SQL, dataset])

  const lessons = useMemo(() => mysql.C.filter((lesson) => {
    const normalized = search.trim().toLowerCase()
    return !normalized || `${lesson.t} ${lesson.b} ${lesson.s}`.toLowerCase().includes(normalized)
  }), [search])
  const currentLesson = lessons.find((lesson) => mysql.C.indexOf(lesson) === lessonIndex) || lessons[0]
  const currentLessonIndex = currentLesson ? mysql.C.indexOf(currentLesson) : -1
  const examples = currentLesson ? mysql.TRY[currentLesson.t.replace(/^\d+\.\s*/, '')] || [] : []
  const challenges = useMemo(() => mysql.CH.map((item, index) => ({ ...item, index })).filter((item) => {
    const levelMatch = challengeLevel === 'All' || item.l === challengeLevel
    const needle = challengeSearch.trim().toLowerCase()
    return levelMatch && (!needle || `${item.t} ${item.p}`.toLowerCase().includes(needle))
  }), [challengeLevel, challengeSearch])
  const challenge = challenges.find((item) => item.index === challengeIndex) || challenges[0]
  const completedChallengeCount = Object.values(progress).filter((item) => item?.ok).length
  const lessonCount = mysql.C.length
  const databaseReady = Boolean(database && databaseDataset === dataset)

  const selectChallenge = (item) => {
    setChallengeIndex(item.index)
    setChallengeQuery(item.pre || '')
    setAnswer('')
    setChallengeFeedback(null)
    setShowSolution(false)
  }

  const finishChallenge = (nextProgress) => {
    setProgress(nextProgress)
    localStorage.setItem('prog', JSON.stringify(nextProgress))
    saveProgress()
  }

  const rememberQuery = (ok) => {
    const nextHistory = [{ query, ok, at: new Date().toLocaleTimeString() }, ...queryHistory].slice(0, 30)
    setQueryHistory(nextHistory)
    localStorage.setItem('devforge-sql-history', JSON.stringify(nextHistory))
  }

  const runPlayground = async () => {
    if (!query.trim() || queryRunning) return
    if (!databaseReady) return

    setQueryRunning(true)
    setQueryExecution(null)
    setQueryError('')
    setQueryFailed(false)
    try {
      let execution
      let executionError
      try {
        execution = runBrowserPlayground(database, query)
      } catch (error) {
        executionError = error
      }
      await savePracticeDatabase(dataset, database.export())
      if (executionError) throw executionError
      setQueryExecution(execution)
      const resultCount = execution.statements.reduce((count, item) => count + item.results.reduce((sum, result) => sum + result.rows.length, 0), 0)
      const affectedCount = execution.statements.reduce((count, item) => count + (item.affectedRows || 0), 0)
      setQueryError(`Completed ${execution.statements.length} statement(s): ${resultCount} row(s) returned, ${affectedCount} row(s) affected. Your practice data is saved in this browser.`)
      rememberQuery(true)
    } catch (error) {
      setQueryError(error.message)
      setQueryFailed(true)
      rememberQuery(false)
    } finally {
      setQueryRunning(false)
    }
  }

  const checkChallenge = () => {
    if (!challenge || !SQL) return
    const nextProgress = { ...progress, [challenge.index]: { ...(progress[challenge.index] || {}), t: (progress[challenge.index]?.t || 0) + 1 } }
    try {
      const db = createDatabase(SQL, challenge.ds || 'hr')
      try {
        if (challenge.sql) {
          const expected = runSql(db, challenge.sql).results.at(-1)
          const expectedAnswer = challenge.k === 'rows' ? expected?.rows.length : expected?.rows[0]?.[0]
          const normalized = (value) => String(value ?? '').trim().toLowerCase().replace(/,/g, '')
          const correct = normalized(answer) === normalized(expectedAnswer)
          if (correct) nextProgress[challenge.index] = { ...nextProgress[challenge.index], ok: true }
          setChallengeFeedback({ correct, message: correct ? 'Correct — your answer matches the query result.' : 'Not quite. Follow the query step by step and try again.', expected: expectedAnswer })
        } else {
          const actual = runSql(db, challengeQuery).results.at(-1)
          const expected = runSql(db, challenge.sol).results.at(-1)
          const correct = Boolean(actual && expected && sameRows(actual.rows, expected.rows, /\border\s+by\b/i.test(challenge.sol)))
          if (correct) nextProgress[challenge.index] = { ...nextProgress[challenge.index], ok: true }
          setChallengeFeedback({
            correct,
            message: correct ? 'Correct — the result matches the reference output.' : 'The result does not match yet. Compare the rows and keep iterating.',
            actual,
            expected,
          })
        }
      } finally {
        db.close()
      }
    } catch (error) {
      setChallengeFeedback({ correct: false, message: error.message })
    }
    finishChallenge(nextProgress)
  }

  const saveQuery = () => {
    const trimmed = query.trim()
    if (!trimmed || savedQueries.includes(trimmed)) return
    const next = [trimmed, ...savedQueries].slice(0, 30)
    setSavedQueries(next)
    localStorage.setItem('devforge-sql-saved', JSON.stringify(next))
  }

  const resetDataset = async () => {
    if (!SQL || !databaseReady) return
    const next = createDatabase(SQL, dataset)
    try {
      await savePracticeDatabase(dataset, next.export())
      databaseRef.current?.close()
      databaseRef.current = next
      setDatabase(next)
      setQueryExecution(null)
      setQueryError('Tables restored to the original sample data in this browser.')
      setQueryFailed(false)
    } catch (error) {
      next.close()
      setQueryError(`Could not restore tables in browser storage: ${error.message}`)
      setQueryFailed(true)
    }
  }

  const markLessonDone = () => {
    if (!currentLesson) return
    const key = String(currentLessonIndex)
    const next = lessonsDone.includes(key) ? lessonsDone : [...lessonsDone, key]
    setLessonsDone(next)
    localStorage.setItem('devforge-mysql-lessons', JSON.stringify(next))
    saveProgress()
  }

  const toggleBookmark = (title) => {
    const next = bookmarks.includes(title) ? bookmarks.filter((item) => item !== title) : [...bookmarks, title]
    setBookmarks(next)
    localStorage.setItem('devforge-bookmarks', JSON.stringify(next))
  }

  const loadExampleQuery = (sampleQuery) => {
    const nextDataset = datasetForQuery(sampleQuery, dataset)
    setDataset(nextDataset)
    setQuery(sampleQuery)
    setTab('playground')
  }

  const onLessonClick = (event) => {
    const tryButton = event.target.closest('button[data-q]')
    if (!tryButton) return
    event.preventDefault()
    loadExampleQuery(tryButton.dataset.q || '')
  }

  return (
    <ModuleShell
      eyebrow="Database fundamentals"
      title="MySQL learn & practice"
      description="Explore the full reference curriculum, run queries against realistic sample databases, and build confidence one exercise at a time."
      icon="database"
      stats={[
        { value: lessonCount, label: 'learning items' },
        { value: mysql.CH.length, label: 'SQL challenges' },
        { value: completedChallengeCount, label: 'solved' },
        { value: bookmarks.length, label: 'saved' },
      ]}
      actions={
        <div className="module-toolbar">
          <SegmentedTabs items={moduleTabs} value={tab} onChange={setTab} label="MySQL learning mode" />
          {tab === 'playground' && (
            <label className="filter-select">
              <span className="sr-only">Sample database</span>
              <select value={dataset} onChange={(event) => {
                const nextDataset = event.target.value
                setDataset(nextDataset)
                localStorage.setItem('devforge-sql-dataset', JSON.stringify(nextDataset))
              }}>
                {Object.entries(mysql.DSN).map(([key, name]) => <option value={key} key={key}>{name}</option>)}
              </select>
            </label>
          )}
        </div>
      }
    >
      {engineError && <div className="error-banner" role="alert">{engineError}</div>}
      {!databaseReady && !engineError && <div className="loading-state"><span className="loading-dot" /> Preparing your browser-stored SQL workspace…</div>}
      {tab === 'learn' && (
        <div className="mysql-layout">
          <aside className="lesson-sidebar" aria-label="MySQL lesson navigation">
            <SearchInput value={search} onChange={setSearch} placeholder="Search lessons" />
            <div className="lesson-links">
              {lessons.map((lesson) => (
                <button type="button" className={`lesson-link ${currentLesson === lesson ? 'active' : ''}`} key={mysql.C.indexOf(lesson)} onClick={() => setLessonIndex(mysql.C.indexOf(lesson))}>
                  <span>{lesson.t}</span>
                  {lessonsDone.includes(String(mysql.C.indexOf(lesson))) && <small>✓ Completed</small>}
                </button>
              ))}
            </div>
            {!lessons.length && <p className="empty-sidebar">No lessons found.</p>}
          </aside>
          {currentLesson ? (
            <section className="mysql-workspace">
              <article className="lesson-card">
                <div className="lesson-kicker"><span className="lesson-type">{currentLesson.s}</span><span>{currentLessonIndex + 1} / {mysql.C.length}</span></div>
                <h2>{currentLesson.t}</h2>
                <button type="button" className={`bookmark lesson-bookmark ${bookmarks.includes(currentLesson.t) ? 'saved' : ''}`} onClick={() => toggleBookmark(currentLesson.t)} aria-label={bookmarks.includes(currentLesson.t) ? 'Remove lesson bookmark' : 'Bookmark lesson'}><Icon name="bookmark" size={16} /><span>{bookmarks.includes(currentLesson.t) ? 'Saved' : 'Save lesson'}</span></button>
                <div className="reference-content mysql-reference" onClick={onLessonClick} dangerouslySetInnerHTML={{ __html: sanitizeMarkup(currentLesson.b) }} />
                {mysqlDeepDives[currentLesson.t] && (
                  <details className="mysql-deep-study">
                    <summary>{currentLesson.t.includes('Buffer pool') ? 'Deep study: cache behavior and memory diagnostics' : 'Deep study: composite indexes and plan analysis'}</summary>
                    <section>
                      <h3>{currentLesson.t.includes('Buffer pool') ? 'How InnoDB caches pages' : 'How the index serves the query'}</h3>
                      {mysqlDeepDives[currentLesson.t].mechanics.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
                    </section>
                    {mysqlDeepDives[currentLesson.t].query ? (
                      <section>
                        <h3>Worked query</h3>
                        <pre><code>{mysqlDeepDives[currentLesson.t].query}</code></pre>
                        <p>Add this candidate index, then compare the plan before and after:</p>
                        <pre><code>{mysqlDeepDives[currentLesson.t].index}</code></pre>
                        <h4>Representative EXPLAIN output</h4>
                        <pre><code>{mysqlDeepDives[currentLesson.t].explain}</code></pre>
                        <p>{mysqlDeepDives[currentLesson.t].explainNotes}</p>
                      </section>
                    ) : (
                      <section>
                        <h3>Collect counters</h3>
                        <pre><code>{mysqlDeepDives[currentLesson.t].diagnostics}</code></pre>
                        <p>{mysqlDeepDives[currentLesson.t].walkthrough}</p>
                      </section>
                    )}
                    <section>
                      <h3>Read the plan, not just the key name</h3>
                      <div className="gap-deep-comparisons">
                        {mysqlDeepDives[currentLesson.t].comparison.map(([label, explanation]) => (
                          <article key={label}><b>{label}</b><p>{explanation}</p></article>
                        ))}
                      </div>
                    </section>
                    <section>
                      <h3>Senior follow-ups</h3>
                      {mysqlDeepDives[currentLesson.t].followUps.map(([question, answer]) => (
                        <article className="gap-deep-followup" key={question}><h4>{question}</h4><p>{answer}</p></article>
                      ))}
                    </section>
                  </details>
                )}
                {currentLesson.t.includes('JOIN visualizer') && (
                  <JoinVisualizer onRunQuery={loadExampleQuery} />
                )}
                {examples.length > 0 && <div className="lesson-examples"><b>Examples to run</b>{examples.map(([label, sampleQuery], index) => <button type="button" key={`${label}-${index}`} onClick={() => loadExampleQuery(sampleQuery)}>{label}<span>→</span></button>)}</div>}
                <div className="complete-row">
                  <span>{lessonsDone.includes(String(currentLessonIndex)) ? 'Lesson completed' : 'Track this lesson in your learning history'}</span>
                  <Button variant="primary-button" onClick={markLessonDone}>{lessonsDone.includes(String(currentLessonIndex)) ? 'Completed ✓' : 'Mark complete'}</Button>
                </div>
              </article>
              <div className="lesson-navigation">
                <Button onClick={() => setLessonIndex(Math.max(0, currentLessonIndex - 1))}>← Previous lesson</Button>
                <Button onClick={() => setLessonIndex(Math.min(mysql.C.length - 1, currentLessonIndex + 1))}>Next lesson →</Button>
              </div>
            </section>
          ) : (
            <div className="empty-state"><Icon name="search" /><b>No lessons found.</b><span>Try a different search term.</span></div>
          )}
        </div>
      )}

      {tab === 'playground' && (
        <div className="playground-layout">
          <section className="playground-main">
            <div className="database-browser">
              <div><p className="eyebrow">{mysql.DSN[dataset]}</p><h2>Explore the tables</h2></div>
              <div className="table-chips">
                {Object.entries(mysql.SETS[dataset] || {}).map(([tableName, table]) => (
                  <button type="button" key={tableName} onClick={() => setQuery(`SELECT * FROM ${tableName}`)}>
                    <b>{tableName}</b><small>{table.rows.length} rows · {table.cols.length} columns</small>
                  </button>
                ))}
              </div>
            </div>
            <section className="sql-editor">
              <div className="editor-bar"><span><i /><i /><i /></span><b>SQL query</b><span>Ctrl / ⌘ + Enter to run</span></div>
              <label className="sr-only" htmlFor="sql-query">SQL query</label>
              <textarea id="sql-query" spellCheck="false" value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => {
                if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') runPlayground()
              }} />
              <div className="sql-toolbar">
                {['SELECT', 'FROM', 'WHERE', 'JOIN', 'GROUP BY', 'ORDER BY', 'LIMIT'].map((clause) => (
                  <button type="button" key={clause} onClick={() => setQuery((value) => `${value}${value.trim() ? '\n' : ''}${clause} `)}>{clause}</button>
                ))}
              </div>
              <div className="editor-actions">
                <Button variant="primary-button" onClick={runPlayground} disabled={queryRunning || !databaseReady}>{queryRunning ? 'Running…' : 'Run query'} <span>▶</span></Button>
                <Button onClick={saveQuery}>Save query</Button>
                <Button onClick={resetDataset} disabled={!databaseReady}>Reset sample tables</Button>
              </div>
            </section>
              <div className="engine-notice"><b>Private, browser-only practice</b><p>SQL runs locally in this browser using SQLite. Your custom tables and rows are stored in this browser’s IndexedDB; progress, saved queries, and history use browser storage too. No account or app server is used. This is not a MySQL engine, so MySQL-specific syntax and optimizer plans are not emulated. Clear this site’s browser data to erase your local progress and SQL data.</p></div>
            {queryError && <div className={`query-message ${queryFailed ? 'error' : 'success'}`} role={queryFailed ? 'alert' : 'status'}>{queryError}</div>}
            {queryExecution && <QueryExecution execution={queryExecution} />}
            {(savedQueries.length > 0 || queryHistory.length > 0) && (
              <div className="query-library">
                {savedQueries.length > 0 && <div><h3>Saved queries</h3>{savedQueries.slice(0, 5).map((item) => <button key={item} onClick={() => setQuery(item)}>{item}</button>)}</div>}
                {queryHistory.length > 0 && <div><h3>Recent runs</h3>{queryHistory.slice(0, 5).map((item, index) => <button key={`${item.at}-${index}`} onClick={() => setQuery(item.query)}><span className={item.ok ? 'history-ok' : 'history-error'}>{item.ok ? '✓' : '×'}</span>{item.query}</button>)}</div>}
              </div>
            )}
          </section>
          <aside className="playground-guide">
            <p className="eyebrow">Reference</p><h3>SQL practice notes</h3>
            <p>Write one statement or a semicolon-separated batch. Every statement result is shown; SELECT queries also show their logical clause order.</p>
            <div className="insight"><b>Browser storage</b><p>Custom tables and rows are stored on this device in your browser. Use <b>Reset sample tables</b> to clear custom changes for the selected dataset and restore its sample data.</p></div>
            {engineError && <p className="query-error">{engineError}</p>}
          </aside>
        </div>
      )}

      {tab === 'challenges' && (
        <>
        <div className="engine-notice"><b>Browser-only challenge checker</b><p>Challenge submissions are checked against bundled SQLite sample data in your browser. MySQL-specific syntax and optimizer behavior are not emulated.</p></div>
        <div className="sql-challenge-layout">
          <aside className="sql-challenge-list">
            <div className="challenge-filters">
              <SearchInput value={challengeSearch} onChange={setChallengeSearch} placeholder="Find a SQL challenge" />
              <div className="filter-row">
                {['All', 'Beginner', 'Intermediate', 'Advanced', 'Expert', 'Find error', 'Predict'].map((level) => (
                  <button type="button" className={`filter ${challengeLevel === level ? 'active' : ''}`} key={level} onClick={() => setChallengeLevel(level)}>{level}</button>
                ))}
              </div>
            </div>
            <div className="sql-challenge-links">
              {challenges.map((item) => (
                <button type="button" key={item.index} className={`sql-challenge-item ${challenge?.index === item.index ? 'active' : ''}`} onClick={() => selectChallenge(item)}>
                  <span>{progress[item.index]?.ok ? '✓' : String(item.index + 1).padStart(3, '0')}</span><b>{item.t}</b>
                </button>
              ))}
              {!challenges.length && <p className="empty-sidebar">No challenges match those filters.</p>}
            </div>
          </aside>
          {challenge ? (
            <section className="sql-challenge-workspace">
              <article className="prompt-card">
                <div className="card-toolbar"><span className="difficulty beginner">{challenge.l}</span><button type="button" className={`bookmark ${bookmarks.includes(challenge.t) ? 'saved' : ''}`} onClick={() => toggleBookmark(challenge.t)} aria-label={bookmarks.includes(challenge.t) ? 'Remove challenge bookmark' : 'Bookmark challenge'}><Icon name="bookmark" size={16} /></button><span>{progress[challenge.index]?.ok ? '✓ Completed' : 'Challenge'}</span></div>
                <h2>{challenge.t}</h2><p>{challenge.p}</p>
                <p className="muted">Dataset: {mysql.DSN[challenge.ds || 'hr']}. Tables: {Object.keys(mysql.SETS[challenge.ds || 'hr'] || {}).join(', ')}.</p>
                {challenge.sql ? (
                  <>
                    <pre className="challenge-query">{challenge.sql}</pre>
                    <label className="answer-field">Your answer<input value={answer} onChange={(event) => setAnswer(event.target.value)} placeholder="Enter the expected value" onKeyDown={(event) => { if (event.key === 'Enter') checkChallenge() }} /></label>
                  </>
                ) : (
                  <>
                    <label className="sr-only" htmlFor="sql-challenge-query">Your SQL answer</label>
                    <textarea id="sql-challenge-query" className="challenge-query-editor" spellCheck="false" value={challengeQuery} onChange={(event) => setChallengeQuery(event.target.value)} placeholder="Write your SQL query…" />
                  </>
                )}
                <div className="hint-actions">
                  <Button variant="primary-button" onClick={checkChallenge} disabled={!SQL}>{challenge.sql ? 'Check answer' : 'Run and check'}</Button>
                  <Button onClick={() => setShowSolution(!showSolution)}>{showSolution ? 'Hide reference' : 'Show reference'}</Button>
                  {challenge.pre && <span className="difficulty advanced">Find the error</span>}
                </div>
                {showSolution && <div className="solution-panel"><b>Reference answer</b><pre>{challenge.sol}</pre>{challenge.why && <p>{challenge.why}</p>}</div>}
                {challengeFeedback && (
                  <div className={`challenge-feedback ${challengeFeedback.correct ? 'correct' : ''}`} role="status">
                    <b>{challengeFeedback.correct ? 'Correct' : 'Keep practicing'}</b><p>{challengeFeedback.message}</p>
                    {challengeFeedback.actual && <ResultTable result={challengeFeedback.actual} />}
                    {challengeFeedback.expected && !challengeFeedback.correct && <p>Expected: {String(challengeFeedback.expected)}</p>}
                  </div>
                )}
                {challengeFeedback?.actual && !challengeFeedback.correct && <ResultTable result={challengeFeedback.expected} />}
              </article>
            </section>
          ) : <div className="empty-state"><Icon name="search" /><b>No challenges match those filters.</b></div>}
        </div>
        </>
      )}
    </ModuleShell>
  )
}

export default MySQLModule
