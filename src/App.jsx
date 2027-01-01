import { lazy, Suspense, useEffect, useState } from 'react'
import { Button, Card, Icon, PageHeader, Progress } from './components/Shared'

const CodingModule = lazy(() => import('./modules/CodingModule'))
const MySQLModule = lazy(() => import('./modules/MySQLModule'))
const DesignModule = lazy(() => import('./modules/DesignModule'))
const RoadmapModule = lazy(() => import('./modules/RoadmapModule'))
const GapCoverageModule = lazy(() => import('./modules/GapCoverageModule'))
import gapCoverage from './data/gapCoverage.json'

const modules = [
  { id: 'roadmap', name: 'Roadmap', subtitle: '26-phase curriculum', icon: 'network', total: 26 },
  { id: 'coding', name: 'Coding', subtitle: 'Daily challenges', icon: 'code', total: 816 },
  { id: 'mysql', name: 'MySQL', subtitle: 'Learn & practice', icon: 'database', total: 265 },
  { id: 'hld', name: 'HLD', subtitle: 'System design', icon: 'network', total: 44 },
  { id: 'lld', name: 'LLD', subtitle: 'Object design', icon: 'boxes', total: 15 },
  { id: 'react', name: 'React', subtitle: 'Hooks & performance', icon: 'code', total: 30 },
  { id: 'angular', name: 'Angular', subtitle: 'RxJS & architecture', icon: 'network', total: 30 },
  { id: 'aws', name: 'AWS', subtitle: 'Cloud foundations', icon: 'network', total: 25 },
  { id: 'node-advanced', name: 'Node Advanced', subtitle: 'Production Node.js', icon: 'code', total: 20 },
  { id: 'mock', name: 'Mock', subtitle: 'Timed interview practice', icon: 'chat', total: 6 },
]

function readProgress() {
  const parse = (key, fallback = {}) => {
    try { return JSON.parse(localStorage.getItem(key) || JSON.stringify(fallback)) || fallback } catch { return fallback }
  }
  const solved = parse('dc-sv')
  const sql = parse('prog')
  const codingQuiz = parse('devforge-coding-quiz-answers')
  const recall = parse('dp-fc')
  const roadmap = parse('devforge-roadmap-progress')
  const gapProgress = parse('devforge-gap-progress')
  const designTopics = Object.entries(recall).filter(([key, rating]) => /^(hld|lld):/.test(key) && Number(rating) >= 3)
  const designRecall = Object.entries(recall).filter(([key, rating]) => key.startsWith('card:') && Number(rating) >= 3).length
  return {
    roadmap: Object.values(roadmap).filter((item) => item?.status === 'completed').length,
    coding: Object.keys(solved).length + parse('devforge-coding-lessons', []).length + Object.keys(codingQuiz).length,
    mysql: Object.values(sql).filter((item) => item?.ok).length + parse('devforge-mysql-lessons', []).length,
    hld: designTopics.filter(([key]) => key.startsWith('hld:')).length,
    lld: designTopics.filter(([key]) => key.startsWith('lld:')).length,
    designRecall,
    react: Object.values(gapProgress).filter((item) => item?.track === 'react' && item.status === 'completed').length,
    angular: Object.values(gapProgress).filter((item) => item?.track === 'angular' && item.status === 'completed').length,
    aws: Object.values(gapProgress).filter((item) => item?.track === 'aws' && item.status === 'completed').length,
    'node-advanced': Object.values(gapProgress).filter((item) => item?.track === 'node-advanced' && item.status === 'completed').length,
  }
}

function readStreak() {
  try {
    const days = new Set(JSON.parse(localStorage.getItem('dc-done') || '[]'))
    const now = new Date()
    const today = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 864e5)
    let day = days.has(today) ? today : today - 1
    let streak = 0
    while (days.has(day)) {
      streak += 1
      day -= 1
    }
    return streak
  } catch {
    return 0
  }
}

function useStoredState(key, initial) {
  const [value, setValue] = useState(() => {
    try { return JSON.parse(localStorage.getItem(key)) ?? initial } catch { return initial }
  })
  useEffect(() => { localStorage.setItem(key, JSON.stringify(value)) }, [key, value])
  return [value, setValue]
}

function App() {
  const viewFromHash = () => window.location.hash.slice(1).split('/')[0] || 'dashboard'
  const [view, setView] = useState(viewFromHash)
  const [theme, setTheme] = useStoredState('devforge-theme', 'light')
  const [streak, setStreak] = useState(readStreak)
  const [progress, setProgress] = useState(readProgress)
  const [globalSearch, setGlobalSearch] = useState('')
  const [globalResults, setGlobalResults] = useState([])

  useEffect(() => {
    const needle = globalSearch.trim().toLowerCase()
    if (needle.length < 2) {
      setGlobalResults([])
      return undefined
    }
    let cancelled = false
    Promise.all([
      import('./data/backendRoadmap.json'),
      import('./data/design.json'),
    ]).then(([roadmapModule, designModule]) => {
      if (cancelled) return
      const roadmap = roadmapModule.default
      const design = designModule.default
      const results = []
      roadmap.phases.forEach((phase) => {
        phase.topics.forEach((topic) => {
          if (`${phase.title} ${topic.title} ${topic.markdown.slice(0, 500)}`.toLowerCase().includes(needle)) {
            results.push({ type: 'Roadmap', title: topic.title, detail: phase.title, view: 'roadmap', hash: `roadmap/${phase.number}/${phase.topics.indexOf(topic)}` })
          }
        })
      })
      Object.entries(gapCoverage).forEach(([track, trackData]) => {
        trackData.topics.forEach((topic) => {
          if (`${topic.title} ${topic.summary} ${topic.answer}`.toLowerCase().includes(needle)) {
            results.push({ type: track, title: topic.title, detail: trackData.title, view: track, hash: `${track}/${topic.id}` })
          }
        })
      })
      ['hld', 'lld'].forEach((type) => {
        design[type].forEach((topic) => {
          if (`${topic.title} ${topic.text}`.toLowerCase().includes(needle)) {
            results.push({ type: type.toUpperCase(), title: topic.title, detail: 'System design studio', view: type, hash: `${type}/${topic.id}` })
          }
        })
      })
      setGlobalResults(results.slice(0, 12))
    })
    return () => { cancelled = true }
  }, [globalSearch])

  useEffect(() => { document.documentElement.dataset.theme = theme }, [theme])
  useEffect(() => {
    const syncViewFromHash = () => {
      const nextView = viewFromHash()
      if (nextView === 'interview-prep') {
        window.history.replaceState(null, '', '#dashboard')
        setView('dashboard')
        return
      }
      setView(nextView)
    }
    window.addEventListener('hashchange', syncViewFromHash)
    if (!window.location.hash) window.history.replaceState(null, '', '#dashboard')
    syncViewFromHash()
    return () => window.removeEventListener('hashchange', syncViewFromHash)
  }, [])
  const navigate = (nextView) => {
    setView(nextView)
    window.location.hash = nextView
  }
  useEffect(() => {
    const refresh = () => {
      setProgress(readProgress())
      setStreak(readStreak())
    }
    window.addEventListener('storage', refresh)
    window.addEventListener('focus', refresh)
    window.addEventListener('devforge:progress', refresh)
    return () => {
      window.removeEventListener('storage', refresh)
      window.removeEventListener('focus', refresh)
      window.removeEventListener('devforge:progress', refresh)
    }
  }, [])

  const nav = [
    { id: 'dashboard', name: 'Dashboard', icon: 'dashboard' },
    ...modules.map(({ id, name, icon }) => ({ id, name, icon })),
  ]

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <button className="brand" onClick={() => navigate('dashboard')} aria-label="DevForge dashboard">
          <span className="brand-mark"><Icon name="code" size={18} /></span>
          <span>DevForge</span>
        </button>
        <nav className="side-nav" aria-label="Main navigation">
          {nav.map((item) => (
            <button key={item.id} className={view === item.id ? 'active' : ''} onClick={() => navigate(item.id)}>
              <Icon name={item.icon} /><span>{item.name}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-footer">
          <div className="streak-mini"><Icon name="flame" size={17} /><strong>{streak}</strong><span>day streak</span></div>
          <button className="icon-button" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} aria-label="Toggle theme">
            <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
          </button>
        </div>
      </aside>

      <main className="main-content">
        {view === 'dashboard'
          ? <Dashboard setView={navigate} progress={progress} streak={streak} theme={theme} setTheme={setTheme} globalSearch={globalSearch} setGlobalSearch={setGlobalSearch} globalResults={globalResults} />
          : <Suspense fallback={<div className="module-loading"><span className="loading-dot" />Loading learning module…</div>}>
              {view === 'coding' && <CodingModule />}
              {view === 'mysql' && <MySQLModule />}
              {view === 'roadmap' && <RoadmapModule />}
              {view === 'mock' && <RoadmapModule key="mock" initialMode="interview" />}
              {(view === 'hld' || view === 'lld') && <DesignModule key={view} initialType={view} />}
              {['react', 'angular', 'aws', 'node-advanced'].includes(view) && <GapCoverageModule key={view} track={view} />}
            </Suspense>}
      </main>

      <nav className="mobile-nav" aria-label="Mobile navigation">
        {nav.map((item) => (
          <button key={item.id} className={view === item.id ? 'active' : ''} onClick={() => navigate(item.id)}>
            <Icon name={item.icon} size={19} /><span>{item.name}</span>
          </button>
        ))}
      </nav>
    </div>
  )
}

function Dashboard({ setView, progress, streak, theme, setTheme, globalSearch, setGlobalSearch, globalResults }) {
  const today = new Intl.DateTimeFormat('en', { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date())
  const allDone = progress.coding + progress.mysql + progress.hld + progress.lld + progress.roadmap
    + (progress.react || 0) + (progress.angular || 0) + (progress.aws || 0)
    + (progress['node-advanced'] || 0)
  const badges = [
    { title: 'First step', detail: 'Complete any learning item', mark: '01', unlocked: allDone >= 1 },
    { title: 'Practice builder', detail: 'Solve five challenges', mark: '05', unlocked: progress.coding >= 5 },
    { title: 'Streak keeper', detail: 'Reach a 7-day streak', mark: '07', unlocked: streak >= 7 },
  ]
  return (
    <div className="page">
      <PageHeader eyebrow={today} title="Keep your momentum." aside={
        <div className="profile-actions">
          <button className="icon-button" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} aria-label="Toggle theme">
            <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
          </button>
          <span className="avatar" aria-label="Learner profile">DF</span>
        </div>
      } />

      <section className="hero-grid">
        <article className="hero-card">
          <div>
            <p className="eyebrow inverse">Daily focus</p>
            <h2>Choose your next challenge</h2>
            <p>Continue where you left off across all four learning paths.</p>
          </div>
          <Button variant="secondary-button" onClick={() => setView('coding')}>Open coding challenges <span>→</span></Button>
        </article>
        <article className="streak-card">
          <div className="streak-icon"><Icon name="flame" size={24} /></div>
          <div><p className="eyebrow">Current streak</p><strong>{streak} days</strong><p>Keep a steady learning rhythm</p></div>
        </article>
      </section>

      <section className="global-search-panel">
        <label className="global-search-box">
          <Icon name="search" size={18} />
          <span className="sr-only">Search all DevForge content</span>
          <input
            value={globalSearch}
            onChange={(event) => setGlobalSearch(event.target.value)}
            placeholder="Search React, Angular, AWS, Node, HLD, LLD, or roadmap topics"
          />
        </label>
        {globalSearch.trim().length >= 2 && (
          <div className="global-search-results" role="region" aria-label="Global search results">
            {globalResults.map((result) => (
              <button
                type="button"
                key={`${result.view}:${result.hash}:${result.title}`}
                onClick={() => {
                  setGlobalSearch('')
                  setView(result.view)
                  window.location.hash = result.hash
                }}
              >
                <span>{result.type}</span>
                <b>{result.title}</b>
                <small>{result.detail}</small>
              </button>
            ))}
            {!globalResults.length && <p className="empty-sidebar">No content matches "{globalSearch.trim()}".</p>}
          </div>
        )}
      </section>

      <section>
        <div className="section-heading"><div><p className="eyebrow">Learning paths</p><h2>Continue learning</h2></div><span className="muted">{allDone} items completed across your paths</span></div>
        <div className="module-grid">
          {modules.map((item) => {
            const count = progress[item.id] || 0
            const isDesign = item.id === 'hld' || item.id === 'lld'
            const percent = Math.min(100, Math.round((count / item.total) * 100))
            return (
              <button className={`module-card ${item.id}`} key={item.id} onClick={() => setView(item.id)}>
                <div className="module-card-top"><span className="module-icon"><Icon name={item.icon} /></span><span className="arrow">→</span></div>
                <h3>{item.name}</h3>
                <p>{item.subtitle}</p>
                <Progress value={percent} label={`${item.name}: ${percent}% complete`} />
                <div className="module-meta"><span>{count} {isDesign ? 'topics completed' : 'completed'}</span><span>{isDesign ? 'Saved on this device' : 'Saved on this device'}</span></div>
              </button>
            )
          })}
        </div>
      </section>

      <section className="dashboard-bottom">
        <Card>
          <div className="section-heading compact"><div><p className="eyebrow">Your workspace</p><h2>Pick up a reference</h2></div></div>
          <div className="quick-links">
            <button onClick={() => setView('roadmap')}><Icon name="network" /><span><b>Backend Roadmap</b><small>All 26 phases, lessons, quizzes, and mock interviews</small></span><i>→</i></button>
            <button onClick={() => setView('coding')}><Icon name="code" /><span><b>Daily Challenge</b><small>Problems, editor, timer, and test feedback</small></span><i>→</i></button>
            <button onClick={() => setView('mysql')}><Icon name="database" /><span><b>MySQL Lab</b><small>MySQL lessons, browser-only SQL practice, and exercises</small></span><i>→</i></button>
            <button onClick={() => setView('hld')}><Icon name="network" /><span><b>Design Playground</b><small>LLD, HLD, recall cards, and cheat sheet</small></span><i>→</i></button>
          </div>
        </Card>
        <Card>
          <div className="section-heading compact"><div><p className="eyebrow">Milestones</p><h2>Learning momentum</h2></div></div>
          <div className="achievement-summary"><span><Icon name="flame" size={20} /></span><div><b>{streak}-day streak</b><small>Your practice history remains saved in this browser.</small></div></div>
          <div className="badges-row">
            {badges.map((badge) => (
              <div className={`achievement ${badge.unlocked ? '' : 'muted-badge'}`} key={badge.title}>
                <span>{badge.mark}</span><b>{badge.title}</b><small>{badge.detail}</small>
              </div>
            ))}
          </div>
          <p className="progress-note">Your lessons, coding challenges, SQL exercises, quizzes, flashcards, and design references are saved in this browser. Clear this site’s browser data to erase them.</p>
        </Card>
      </section>
    </div>
  )
}

export default App
