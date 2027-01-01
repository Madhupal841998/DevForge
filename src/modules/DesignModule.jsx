import { useEffect, useMemo, useState } from 'react'
import design from '../data/design.json'
import hldFlows from '../data/design-hld-flows.json'
import hldQuizzes from '../data/design-hld-quizzes.json'
import quizzes from '../data/design-quizzes.json'
import assessments from '../data/design-assessments.json'
import designCasework from '../data/designCasework'
import { Button, Icon } from '../components/Shared'
import ModuleShell, { readStored, saveProgress, SearchInput, SegmentedTabs } from '../components/ModuleShell'
import sanitizeMarkup from '../utils/sanitizeMarkup'

const typeTabs = [
  { id: 'hld', label: 'High-level design' },
  { id: 'lld', label: 'Low-level design' },
]

const learningTabs = [
  { id: 'topics', label: 'Topics' },
  { id: 'casework', label: 'Deep case studies' },
  { id: 'recall', label: 'Recall cards' },
  { id: 'assessment', label: 'Assessments' },
  { id: 'cheatsheet', label: 'Cheat sheet' },
]

const nativeDemoIds = new Set(['oop', 'singleton', 'factory', 'strategy', 'observer', 'decorator', 'state', 'parking'])

function formatTopicTitle(title) {
  return title
    .replace(/(Creational|Structural|Behavioral|Advanced|Cheat sheet|Putting it together|Avoid these|15 questions|10 questions)/g, ' $1')
    .replace(/\s+/g, ' ')
    .trim()
}

function getTopicHeading(topic) {
  const markup = topic.html.match(/<h2\b[^>]*>([\s\S]*?)<\/h2>/i)?.[1]
  if (!markup) return { title: formatTopicTitle(topic.title), badge: '' }
  const heading = new DOMParser().parseFromString(markup, 'text/html')
  const badgeElement = heading.body.querySelector('.b')
  const badge = badgeElement?.textContent.trim() || ''
  badgeElement?.remove()
  return { title: heading.body.textContent.trim(), badge }
}

function stripTopicHeading(markup) {
  return markup.replace(/^\s*<h2\b[^>]*>[\s\S]*?<\/h2>/i, '')
}

function PatternDemo({ type }) {
  const [output, setOutput] = useState('')
  const [calls, setCalls] = useState(0)
  const [subscribers, setSubscribers] = useState(['Asha'])
  const [published, setPublished] = useState(0)
  const [decorations, setDecorations] = useState([])
  const [door, setDoor] = useState('Closed')
  const [spots, setSpots] = useState(() => ['car', 'car', 'car', 'car', 'bike', 'bike'].map((vehicle) => ({ vehicle, ticket: '', parkedAt: 0 })))
  const [ticketNumber, setTicketNumber] = useState(100)

  const addDecoration = (name, price) => setDecorations((current) => [...current, { name, price }])
  const changeDoor = (action) => {
    const nextDoor = { Locked: { unlock: 'Closed' }, Closed: { open: 'Open', lock: 'Locked' }, Open: { close: 'Closed' } }[door]?.[action]
    if (!nextDoor) {
      setOutput(`Blocked: cannot ${action} when ${door}`)
      return
    }
    setOutput(`${door} → ${action} → ${nextDoor}`)
    setDoor(nextDoor)
  }
  const parkVehicle = (vehicle) => {
    const index = spots.findIndex((spot) => spot.vehicle === vehicle && !spot.ticket)
    if (index < 0) {
      setOutput(`No free ${vehicle} spot`)
      return
    }
    const ticket = `T${ticketNumber}`
    setTicketNumber((number) => number + 1)
    setSpots((current) => current.map((spot, spotIndex) => spotIndex === index ? { ...spot, ticket, parkedAt: Date.now() } : spot))
    setOutput(`Ticket ${ticket} issued for a ${vehicle}`)
  }
  const closeParkingTicket = (index) => {
    const spot = spots[index]
    if (!spot.ticket) return
    const fee = Math.max(1, Math.round((Date.now() - spot.parkedAt) / 1000)) * 2
    setSpots((current) => current.map((item, spotIndex) => spotIndex === index ? { ...item, ticket: '', parkedAt: 0 } : item))
    setOutput(`Ticket closed. Fee: ₹${fee}`)
  }

  let controls = null
  let result = output || 'Choose an action to see the pattern in use.'

  if (type === 'oop') {
    controls = <><Button onClick={() => setOutput('π × r² = 78.5 (r = 5)')}>Circle.area()</Button><Button onClick={() => setOutput('side² = 25 (side = 5)')}>Square.area()</Button></>
  } else if (type === 'singleton') {
    controls = <><Button onClick={() => setCalls((count) => count + 1)}>getInstance()</Button><Button onClick={() => { setCalls(0); setOutput('Reset') }}>Reset</Button></>
    result = calls ? `${calls === 1 ? 'Created new instance.' : 'Same object returned.'} Calls: ${calls}, Instances: 1` : output || 'Nobody asked yet.'
  } else if (type === 'factory') {
    controls = ['car', 'bike', 'truck'].map((vehicle) => <Button key={vehicle} onClick={() => setOutput(({ car: '🚗 Car created, 4 wheels', bike: '🏍️ Bike created, 2 wheels', truck: '🚚 Truck created, 6 wheels' })[vehicle])}>create("{vehicle}")</Button>)
    result = output || 'Ask the factory for a vehicle.'
  } else if (type === 'strategy') {
    controls = [['UPI', 0], ['Card', 0.02], ['Wallet', 0.01]].map(([method, fee]) => <Button key={method} onClick={() => setOutput(`${method} strategy: fee ₹${1000 * fee}, total ₹${1000 + 1000 * fee}`)}>{method}</Button>)
    result = output || 'Pick a strategy.'
  } else if (type === 'observer') {
    controls = <><div className="pattern-demo-actions">{['Asha', 'Ravi', 'Meera'].map((name) => <Button key={name} className={subscribers.includes(name) ? 'selected' : ''} onClick={() => setSubscribers((current) => current.includes(name) ? current.filter((item) => item !== name) : [...current, name])}>{name}{subscribers.includes(name) ? ' 🔔' : ''}</Button>)}</div><Button variant="primary-button" onClick={() => setPublished((count) => count + 1)}>Publish new video</Button></>
    result = published ? subscribers.length ? subscribers.map((name) => `${name} got: Video #${published}`).join(' · ') : 'No subscribers. Nobody notified.' : 'Tap names to subscribe or unsubscribe, then publish a video.'
  } else if (type === 'decorator') {
    controls = <>{[['Ginger', 5], ['Sugar', 2], ['Elaichi', 4]].map(([name, price]) => <Button key={name} onClick={() => addDecoration(name, price)}>+ {name} ₹{price}</Button>)}<Button onClick={() => { setDecorations([]); setOutput('') }}>Reset</Button></>
    result = `Tea${decorations.map(({ name }) => ` + ${name}`).join('')} = ₹${10 + decorations.reduce((sum, item) => sum + item.price, 0)}`
  } else if (type === 'state') {
    controls = ['open', 'close', 'lock', 'unlock'].map((action) => <Button key={action} onClick={() => changeDoor(action)}>{action}</Button>)
    result = output || `Door is: ${door}`
  } else if (type === 'parking') {
    controls = <><Button onClick={() => parkVehicle('car')}>Park car</Button><Button onClick={() => parkVehicle('bike')}>Park bike</Button></>
    result = output || 'Lot is empty.'
  }

  return (
    <section className="pattern-demo">
      <h4>Try it</h4>
      {type === 'parking' && <p className="pattern-demo-hint">Click a filled spot to exit and pay ₹2 per second.</p>}
      {type === 'observer' && <p className="pattern-demo-hint">Tap names to subscribe or unsubscribe.</p>}
      <div className="pattern-demo-actions">{controls}</div>
      {type === 'parking' && <div className="parking-spots">{spots.map((spot, index) => <button type="button" className={`parking-spot ${spot.ticket ? 'occupied' : ''}`} key={index} onClick={() => closeParkingTicket(index)} disabled={!spot.ticket} aria-label={`Spot ${index + 1}: ${spot.ticket ? `${spot.vehicle}, ticket ${spot.ticket}. Click to exit` : `free ${spot.vehicle} spot`}`}>{spot.vehicle === 'car' ? '🚗' : '🏍️'} {spot.ticket || 'free'}</button>)}</div>}
      <p className="pattern-demo-output" role="status" aria-live="polite">{result}</p>
    </section>
  )
}

function parseQuestion(raw) {
  const parts = raw.split('|')
  const answerIndex = Number(parts[parts.length - 2])
  return {
    question: parts[0],
    options: parts.slice(1, -2),
    answerIndex,
    explanation: parts[parts.length - 1],
  }
}

function FlowWalkthrough({ flow }) {
  const [actorsText, stepsText] = flow.split('#')
  const actors = actorsText.split(',')
  const steps = stepsText.split('|').filter(Boolean).map((rawStep) => {
    const [from, to, label, ...detail] = rawStep.split('>')
    return { from: Number(from), to: Number(to), label, detail: detail.join('>') }
  })
  const [stepIndex, setStepIndex] = useState(-1)
  const [playing, setPlaying] = useState(false)
  const step = steps[stepIndex]

  useEffect(() => {
    if (!playing) return undefined
    if (stepIndex >= steps.length - 1) {
      setPlaying(false)
      return undefined
    }
    const timeout = window.setTimeout(() => setStepIndex((current) => current + 1), 1200)
    return () => window.clearTimeout(timeout)
  }, [playing, stepIndex, steps.length])

  const move = (offset) => {
    setPlaying(false)
    setStepIndex((current) => Math.max(-1, Math.min(steps.length - 1, current + offset)))
  }

  const togglePlay = () => {
    if (playing) {
      setPlaying(false)
      return
    }
    if (stepIndex >= steps.length - 1) setStepIndex(-1)
    setPlaying(true)
  }

  return (
    <section className="flow-walkthrough">
      <div className="assessment-heading"><span className="eyebrow">Architecture walkthrough</span><span>{stepIndex < 0 ? 0 : stepIndex + 1} / {steps.length} steps</span></div>
      <div className="flow-actors" aria-label="System components">
        {actors.map((actor, index) => <span className={step && (step.from === index || step.to === index) ? 'active' : ''} key={`${actor}-${index}`}>{actor}</span>)}
      </div>
      <div className="flow-step" aria-live="polite">
        {step ? <><b>{actors[step.from] || 'System'} → {actors[step.to] || 'System'}: {step.label}</b><p>{step.detail}</p></> : <p>Start the walkthrough to follow a request through the system.</p>}
      </div>
      <div className="flow-controls">
        <Button onClick={() => move(-1)} disabled={stepIndex < 0}>Previous</Button>
        <Button variant="primary-button" onClick={togglePlay}>{playing ? 'Pause' : stepIndex >= steps.length - 1 ? 'Replay' : 'Play'}</Button>
        <Button onClick={() => move(1)} disabled={stepIndex >= steps.length - 1}>Next step →</Button>
      </div>
    </section>
  )
}

function pickRandomQuestions(size, type) {
  const bank = type === 'hld' ? Object.values(hldQuizzes).flat() : [...Object.values(quizzes).flat(), ...assessments]
  for (let index = bank.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1))
    const value = bank[index]
    bank[index] = bank[swapIndex]
    bank[swapIndex] = value
  }
  return bank.slice(0, size).map(parseQuestion)
}

function FinalAssessment({ type, onFinish }) {
  const total = type === 'hld' ? 10 : 15
  const target = type === 'hld' ? 8 : 12
  const [questions, setQuestions] = useState([])
  const [answers, setAnswers] = useState([])
  const [index, setIndex] = useState(0)
  const [finished, setFinished] = useState(false)
  const [scenarioMode, setScenarioMode] = useState(false)
  const [scenarioAnswer, setScenarioAnswer] = useState('')
  const [scenarioChecks, setScenarioChecks] = useState([])
  const [scenarioSubmitted, setScenarioSubmitted] = useState(false)
  const scenarios = designCasework.filter((item) => item.type === type)
  const [scenarioId, setScenarioId] = useState(() => scenarios[0]?.id || '')
  const score = answers.reduce((sum, answer, questionIndex) => sum + (answer === questions[questionIndex]?.answerIndex ? 1 : 0), 0)
  const question = questions[index]
  const scenario = scenarios.find((item) => item.id === scenarioId)

  const start = () => {
    setQuestions(pickRandomQuestions(total, type))
    setAnswers([])
    setIndex(0)
    setFinished(false)
  }

  const answer = (optionIndex) => {
    if (answers[index] !== undefined) return
    const next = [...answers]
    next[index] = optionIndex
    setAnswers(next)
  }

  const next = () => {
    if (index + 1 < total) {
      setIndex((value) => value + 1)
      return
    }
    const finalScore = answers.reduce((sum, selected, questionIndex) => sum + (selected === questions[questionIndex]?.answerIndex ? 1 : 0), 0)
    setFinished(true)
    onFinish(`final:${type}`, finalScore, total)
  }

  if (scenarioMode && scenario) {
    const criteria = [
      'I translated the prompt into functional and non-functional requirements.',
      'I estimated load/storage and stated assumptions.',
      'I drew or described components, data ownership, and request flow.',
      'I addressed consistency, failure recovery, and security.',
      'I stated a trade-off and a measurable validation/test plan.',
    ]
    return (
      <section className="assessment-card final-assessment case-challenge">
        <p className="eyebrow">{type.toUpperCase()} timed-design challenge · no auto-grading</p>
        <label className="interview-set-select">Scenario
          <select value={scenarioId} onChange={(event) => {
            setScenarioId(event.target.value)
            setScenarioAnswer('')
            setScenarioChecks([])
            setScenarioSubmitted(false)
          }}>
            {scenarios.map((item) => <option value={item.id} key={item.id}>{item.title}</option>)}
          </select>
        </label>
        <h3>{scenario.title}</h3>
        <p>{scenario.requirements}</p>
        <p><b>Capacity prompt:</b> {scenario.capacity}</p>
        <p>Write a design from memory. Include requirements, capacity assumptions, APIs/data, a request or state flow, failure handling, and one trade-off.</p>
        <textarea value={scenarioAnswer} onChange={(event) => setScenarioAnswer(event.target.value)} rows={12} placeholder="Write the design. Include concrete assumptions and the critical flow..." disabled={scenarioSubmitted} />
        <fieldset className="self-review-checklist" disabled={scenarioSubmitted}>
          <legend>Review your design against the constraints</legend>
          {criteria.map((criterion) => (
            <label key={criterion}>
              <input
                type="checkbox"
                checked={scenarioChecks.includes(criterion)}
                onChange={() => setScenarioChecks((current) => current.includes(criterion)
                  ? current.filter((item) => item !== criterion)
                  : [...current, criterion])}
              />
              <span>{criterion}</span>
            </label>
          ))}
        </fieldset>
        {scenarioSubmitted
          ? <>
            <p role="status">Design review complete: {scenarioChecks.length} of {criteria.length} criteria covered. This is not a correctness score.</p>
            <details className="model-answer">
              <summary>Compare with the design reference</summary>
              <p><b>API:</b> {scenario.api}</p>
              <p><b>Data model:</b> {scenario.model}</p>
              <pre><code>{scenario.diagram}</code></pre>
              <pre><code>{scenario.code}</code></pre>
              <p><b>Trade-offs:</b> {scenario.tradeoffs}</p>
              <p><b>Failure handling:</b> {scenario.failure}</p>
              <p><b>Tests:</b> {scenario.tests}</p>
            </details>
          </>
          : <Button variant="primary-button" disabled={scenarioAnswer.trim().length < 120} onClick={() => setScenarioSubmitted(true)}>Review my design</Button>}
        <Button onClick={() => { setScenarioMode(false); setScenarioAnswer(''); setScenarioChecks([]); setScenarioSubmitted(false) }}>Back to quiz</Button>
      </section>
    )
  }

  if (!questions.length || finished) {
    return (
      <section className="assessment-card final-assessment">
        <p className="eyebrow">{type.toUpperCase()} final assessment</p>
        <h3>{finished ? `Your score: ${score} / ${total}` : `${total} questions · ${target} to pass`}</h3>
        <p>{finished ? (score >= target ? 'You passed. Keep the concepts fresh with another round.' : 'Review your topics and try a fresh randomized set.') : `Questions are selected from ${type === 'hld' ? 'the HLD lesson and common-mistake quizzes' : 'the original LLD quiz and case-study banks'}.`}</p>
        <div className="roadmap-actions">
          <Button variant="primary-button" onClick={start}>{finished ? 'Try another set' : 'Start the test'}</Button>
          <Button onClick={() => { setScenarioMode(true); setScenarioAnswer(''); setScenarioChecks([]); setScenarioSubmitted(false) }}>Start scenario design challenge</Button>
        </div>
      </section>
    )
  }

  const selected = answers[index]
  return (
    <section className="assessment-card final-assessment">
      <div className="assessment-heading"><span className="eyebrow">{type.toUpperCase()} final assessment</span><span>{index + 1} / {total} · {score} correct</span></div>
      <h3>{question.question}</h3>
      <div className="quiz-options">
        {question.options.map((option, optionIndex) => {
          const answered = selected !== undefined
          const state = answered && optionIndex === question.answerIndex ? 'correct' : answered && selected === optionIndex ? 'wrong' : ''
          return <button type="button" className={state} key={`${option}-${optionIndex}`} disabled={answered} onClick={() => answer(optionIndex)}>{option}</button>
        })}
      </div>
      {selected !== undefined && <p className={`quiz-feedback ${selected === question.answerIndex ? 'correct-text' : 'wrong-text'}`}>{question.explanation}</p>}
      <Button variant="primary-button" disabled={selected === undefined} onClick={next}>{index + 1 === total ? 'Finish assessment' : 'Next question →'}</Button>
    </section>
  )
}

function QuizGroup({ id, title, questions, onFinish }) {
  const [answers, setAnswers] = useState({})
  const [finished, setFinished] = useState(false)
  const parsed = questions.map(parseQuestion)

  const choose = (questionIndex, optionIndex) => {
    if (finished || answers[questionIndex] !== undefined) return
    const next = { ...answers, [questionIndex]: optionIndex }
    setAnswers(next)
    if (Object.keys(next).length === parsed.length) {
      const score = parsed.reduce((total, item, index) => total + (next[index] === item.answerIndex ? 1 : 0), 0)
      setFinished(true)
      onFinish(id, score, parsed.length)
    }
  }

  const retry = () => {
    setAnswers({})
    setFinished(false)
  }

  return (
    <section className="assessment-card">
      <div className="assessment-heading"><span className="eyebrow">Knowledge check</span><span>{Object.keys(answers).length} / {parsed.length} answered</span></div>
      <h3>{title}</h3>
      {parsed.map((item, index) => (
        <div className="design-question" key={`${id}-${index}`}>
          <p><b>{index + 1}.</b> {item.question}</p>
          <div className="quiz-options">
            {item.options.map((option, optionIndex) => {
              const isSelected = answers[index] === optionIndex
              const answered = answers[index] !== undefined
              const state = answered && optionIndex === item.answerIndex ? 'correct' : isSelected ? 'wrong' : ''
              return (
                <button
                  type="button"
                  className={state}
                  key={option}
                  disabled={answered || finished}
                  onClick={() => choose(index, optionIndex)}
                >
                  {option}
                </button>
              )
            })}
          </div>
          {answers[index] !== undefined && <p className={`quiz-feedback ${answers[index] === item.answerIndex ? 'correct-text' : 'wrong-text'}`}>{answers[index] === item.answerIndex ? '✓ Right. ' : '× Not quite. '}{item.explanation}</p>}
        </div>
      ))}
      {finished && (
        <div className="quiz-finish" role="status">
          <b>Assessment complete: {parsed.reduce((total, item, index) => total + (answers[index] === item.answerIndex ? 1 : 0), 0)} / {parsed.length}</b>
          <Button onClick={retry}>Try again</Button>
        </div>
      )}
    </section>
  )
}

function DesignModule({ initialType = 'hld' }) {
  const hashParts = window.location.hash.slice(1).split('/')
  const hashType = hashParts[0] === 'lld' ? 'lld' : hashParts[0] === 'hld' ? 'hld' : initialType
  const [type, setType] = useState(hashType)
  const [tab, setTab] = useState('topics')
  const [search, setSearch] = useState('')
  const [activeId, setActiveId] = useState(() => hashParts[1] || design[hashType][0]?.id)
  const [activeCaseId, setActiveCaseId] = useState(() => hashParts[1]?.replace(/^case-/, '') || designCasework.find((item) => item.type === hashType)?.id)
  const [recallIndex, setRecallIndex] = useState(0)
  const [recallFlipped, setRecallFlipped] = useState(false)
  const [recallRatings, setRecallRatings] = useState(() => readStored('dp-fc', {}))
  const [bookmarks, setBookmarks] = useState(() => readStored('devforge-bookmarks', []))
  const [completedTopics, setCompletedTopics] = useState(() => readStored('devforge-design-topics', []))
  const [quizResults, setQuizResults] = useState(() => readStored('devforge-design-results', {}))

  useEffect(() => {
    const syncDesignHash = () => {
      const parts = window.location.hash.slice(1).split('/')
      if (!['hld', 'lld'].includes(parts[0])) return
      setType(parts[0])
      const topicId = parts[1]
      if (topicId && design[parts[0]].some((topic) => topic.id === topicId)) setActiveId(topicId)
      if (topicId?.startsWith('case-')) setActiveCaseId(topicId.slice(5))
      if (parts[2]) setTab(parts[2])
    }
    window.addEventListener('hashchange', syncDesignHash)
    syncDesignHash()
    return () => window.removeEventListener('hashchange', syncDesignHash)
  }, [])

  const topics = useMemo(() => design[type].filter((topic) => {
    const needle = search.trim().toLowerCase()
    return !needle || `${topic.title} ${topic.text}`.toLowerCase().includes(needle)
  }), [type, search])
  const topicHeadings = useMemo(() => new Map(design[type].map((topic) => [topic.id, getTopicHeading(topic)])), [type])
  const activeTopic = topics.find((topic) => topic.id === activeId) || topics[0]
  const activeTopicHeading = activeTopic ? topicHeadings.get(activeTopic.id) : null
  const activeHasNativeDemo = type === 'lld' && activeTopic && nativeDemoIds.has(activeTopic.id)
  const activeQuestions = activeTopic ? (type === 'hld' ? hldQuizzes[activeTopic.id] : quizzes[activeTopic.id]) : undefined
  const masteredCards = Object.entries(recallRatings).filter(([key, rating]) => key.startsWith('card:') && Number(rating) >= 3).length
  const currentRecall = design.DK[recallIndex]

  const recordQuiz = (id, score, total) => {
    const next = { ...quizResults, [id]: { score, total, completed: true } }
    setQuizResults(next)
    localStorage.setItem('devforge-design-results', JSON.stringify(next))
    saveProgress()
  }

  const completeTopic = () => {
    if (!activeTopic) return
    const next = completedTopics.includes(`${type}:${activeTopic.id}`) ? completedTopics : [...completedTopics, `${type}:${activeTopic.id}`]
    setCompletedTopics(next)
    localStorage.setItem('devforge-design-topics', JSON.stringify(next))
    const ratings = { ...readStored('dp-fc', {}), [`${type}:${activeTopic.id}`]: 3 }
    setRecallRatings(ratings)
    localStorage.setItem('dp-fc', JSON.stringify(ratings))
    saveProgress()
  }

  const rateRecall = (rating) => {
    const ratings = { ...recallRatings, [`card:${recallIndex}`]: rating }
    setRecallRatings(ratings)
    localStorage.setItem('dp-fc', JSON.stringify(ratings))
    setRecallFlipped(false)
    setRecallIndex((index) => (index + 1) % design.DK.length)
    saveProgress()
  }

  const toggleBookmark = (title) => {
    const next = bookmarks.includes(title) ? bookmarks.filter((item) => item !== title) : [...bookmarks, title]
    setBookmarks(next)
    localStorage.setItem('devforge-bookmarks', JSON.stringify(next))
  }

  return (
    <ModuleShell
      eyebrow="Architecture & object design"
      title="System design studio"
      description="Explore every HLD and LLD reference topic, review key concepts with recall cards, and check your understanding with source-based assessments."
      icon="network"
      stats={[
        { value: design.hld.length, label: 'HLD topics' },
        { value: design.lld.length, label: 'LLD topics' },
        { value: masteredCards, label: 'recall mastered' },
      ]}
      actions={
        <div className="design-toolbar">
          <SegmentedTabs items={typeTabs} value={type} onChange={(value) => {
            setType(value)
            setActiveId(design[value][0]?.id)
            const firstCase = designCasework.find((item) => item.type === value)
            setActiveCaseId(firstCase?.id)
            window.history.replaceState(null, '', `/${value}`)
            window.location.hash = `${value}/${design[value][0]?.id}/topics`
          }} label="Design discipline" />
          <SegmentedTabs items={learningTabs} value={tab} onChange={(value) => {
            setTab(value)
            window.location.hash = `${type}/${activeId || design[type][0]?.id}/${value}`
          }} label="Design learning mode" />
        </div>
      }
    >
      {tab === 'topics' && (
        <div className="design-layout">
          <aside className="topic-list" aria-label={`${type.toUpperCase()} topic navigation`}>
            <SearchInput value={search} onChange={setSearch} placeholder="Search design topics" />
            <div className="topic-links">
              {topics.map((topic, index) => {
                const heading = topicHeadings.get(topic.id) || { title: topic.title, badge: '' }
                return (
                  <button type="button" className={`topic-link ${activeTopic?.id === topic.id ? 'active' : ''}`} key={topic.id} onClick={() => {
                    setActiveId(topic.id)
                    window.location.hash = `${type}/${topic.id}/topics`
                  }}>
                    <span>{completedTopics.includes(`${type}:${topic.id}`) ? '✓' : String(index + 1).padStart(2, '0')}</span>
                    <div className="topic-link-label">
                      <b>{heading.title}</b>
                      {heading.badge && <small>{heading.badge}</small>}
                    </div>
                  </button>
                )
              })}
              {!topics.length && <p className="empty-sidebar">No topics match.</p>}
            </div>
          </aside>
          {activeTopic ? (
            <section className="design-content">
              <article className="lesson-card large">
                <div className="card-toolbar">
                  <span className="lesson-type">{type.toUpperCase()} reference</span>
                  <button
                    type="button"
                    className={`bookmark ${bookmarks.includes(activeTopic.title) ? 'saved' : ''}`}
                    onClick={() => toggleBookmark(activeTopic.title)}
                    aria-label={bookmarks.includes(activeTopic.title) ? 'Remove bookmark' : 'Bookmark topic'}
                  >
                    <Icon name="bookmark" size={17} />
                  </button>
                </div>
                <h2>{activeTopicHeading.title}{activeTopicHeading.badge && <span className="design-topic-badge">{activeTopicHeading.badge}</span>}</h2>
                <div className={`reference-content design-reference ${activeHasNativeDemo ? 'has-native-demo' : ''}`} dangerouslySetInnerHTML={{ __html: sanitizeMarkup(stripTopicHeading(activeTopic.html)) }} />
                {activeHasNativeDemo && <PatternDemo key={activeTopic.id} type={activeTopic.id} />}
                <div className="complete-row">
                  <span>{completedTopics.includes(`${type}:${activeTopic.id}`) ? 'Topic completed' : 'Save your progress on this topic'}</span>
                  <Button variant="primary-button" onClick={completeTopic}>{completedTopics.includes(`${type}:${activeTopic.id}`) ? 'Completed ✓' : 'Mark topic complete'}</Button>
                </div>
              </article>
              {type === 'hld' && hldFlows[activeTopic.id] && <FlowWalkthrough key={activeTopic.id} flow={hldFlows[activeTopic.id]} />}
              {activeTopic.id === 'finaltest'
                ? <FinalAssessment key={type} type={type} onFinish={recordQuiz} />
                : activeQuestions?.length > 0
                ? <QuizGroup id={`topic:${activeTopic.id}`} title={`${activeTopicHeading.title} quiz`} questions={activeQuestions} onFinish={recordQuiz} />
                : <div className="assessment-card"><p className="eyebrow">Topic assessment</p><p>Review the concepts above, then try the full case-study assessment bank.</p><Button onClick={() => setTab('assessment')}>Open assessments</Button></div>}
            </section>
          ) : <div className="empty-state"><Icon name="search" /><b>No topics found.</b><span>Try another search term.</span></div>}
        </div>
      )}

      {tab === 'casework' && (
        <section className="design-casework">
          <div className="assessment-bank-intro">
            <p className="eyebrow">{type.toUpperCase()} interview practice</p>
            <h2>End-to-end design cases</h2>
            <p>Work through requirements, APIs, data models, request flows, failure modes, and trade-offs—not just definitions.</p>
          </div>
          <nav className="design-casework-nav" aria-label={`${type.toUpperCase()} case studies`}>
            {designCasework.filter((item) => item.type === type).map((item) => (
              <button
                type="button"
                key={item.id}
                className={activeCaseId === item.id ? 'active' : ''}
                onClick={() => {
                  setActiveCaseId(item.id)
                  window.location.hash = `${type}/case-${item.id}/casework`
                }}
              >
                {item.title}
              </button>
            ))}
          </nav>
          {designCasework.filter((item) => item.type === type && item.id === activeCaseId).map((item) => (
            <article className="lesson-card large design-casework-card" key={item.id}>
              <h2>{item.title}</h2>
              <div className="gap-answer-block"><p className="eyebrow">Requirements and constraints</p><p>{item.requirements}</p></div>
              <div className="gap-answer-block"><p className="eyebrow">Capacity estimate</p><p>{item.capacity}</p></div>
              <div className="gap-answer-block"><p className="eyebrow">API sketch</p><p>{item.api}</p></div>
              <div className="gap-answer-block"><p className="eyebrow">Data model / classes</p><p>{item.model}</p></div>
              {item.schema && <div className="gap-lab"><p className="eyebrow">Relational schema and invariants</p><pre><code>{item.schema}</code></pre></div>}
              <div className="gap-lab">
                <p className="eyebrow">Architecture / state diagram</p>
                <pre><code>{item.diagram}</code></pre>
                <p className="eyebrow">Request / state flow</p>
                <div className="gap-lab-diagram">{item.flow}</div>
                <pre><code>{item.code}</code></pre>
              </div>
              <div className="gap-answer-block"><p className="eyebrow">Trade-offs</p><p>{item.tradeoffs}</p></div>
              <div className="gap-answer-block gap-trap"><p className="eyebrow">Failures and safeguards</p><p>{item.failure}</p></div>
              <div className="gap-answer-block gap-practice"><p className="eyebrow">Tests to propose</p><p>{item.tests}</p></div>
              {item.deepDive && (
                <details className="case-deep-study">
                  <summary>Senior walkthrough: invariants, alternatives, and follow-ups</summary>
                  <section>
                    <h3>Worked design walkthrough</h3>
                    <p>{item.deepDive.walkthrough}</p>
                  </section>
                  <section>
                    <h3>Compare the design choices</h3>
                    <div className="gap-deep-comparisons">
                      {item.deepDive.comparisons.map(([label, explanation]) => (
                        <article key={label}><b>{label}</b><p>{explanation}</p></article>
                      ))}
                    </div>
                  </section>
                  <section>
                    <h3>Senior follow-ups</h3>
                    {item.deepDive.followUps.map(([question, answer]) => (
                      <article className="gap-deep-followup" key={question}><h4>{question}</h4><p>{answer}</p></article>
                    ))}
                  </section>
                </details>
              )}
            </article>
          ))}
        </section>
      )}

      {tab === 'recall' && (
        <section className="recall-workspace">
          <div className="recall-summary"><span>{masteredCards} / {design.DK.length} mastered</span><span>Card {recallIndex + 1} of {design.DK.length}</span></div>
          <button type="button" className={`recall-card ${recallFlipped ? 'flipped' : ''}`} onClick={() => setRecallFlipped((flipped) => !flipped)}>
            <span className="eyebrow">{recallFlipped ? 'Answer' : 'Recall prompt'}</span>
            <strong>{currentRecall?.split('|')[recallFlipped ? 1 : 0]}</strong>
            <small>{recallFlipped ? 'Tap to see the prompt' : 'Tap to reveal the answer'}</small>
          </button>
          <div className="recall-actions">
            <Button onClick={() => rateRecall(1)}>Again</Button>
            <Button onClick={() => rateRecall(3)}>Got it</Button>
            <Button variant="primary-button" onClick={() => rateRecall(5)}>Easy</Button>
          </div>
          <div className="recall-navigation">
            <Button onClick={() => { setRecallIndex((index) => (index - 1 + design.DK.length) % design.DK.length); setRecallFlipped(false) }}>← Previous</Button>
            <Button onClick={() => { setRecallIndex((index) => (index + 1) % design.DK.length); setRecallFlipped(false) }}>Next →</Button>
          </div>
        </section>
      )}

      {tab === 'assessment' && (
        <section className="assessment-bank">
          <div className="assessment-bank-intro"><p className="eyebrow">Practice what you know</p><h2>Design assessments</h2><p>Start with a scenario design challenge that requires assumptions, capacity math, architecture, trade-offs, failures, and tests. Foundational recall checks are optional below.</p></div>
          <FinalAssessment key={`final-${type}`} type={type} onFinish={recordQuiz} />
          <details className="assessment-quick-checks">
            <summary>Foundational quick-recall checks ({assessments.length})</summary>
            {assessments.map((question, index) => (
              <QuizGroup
                key={`assessment-${index}`}
                id={`case:${index}`}
                title={`Case study ${index + 1}`}
                questions={[question]}
                onFinish={recordQuiz}
              />
            ))}
          </details>
        </section>
      )}

      {tab === 'cheatsheet' && (
        <section className="cheatsheet-layout">
          <div className="assessment-bank-intro"><p className="eyebrow">Quick reference</p><h2>Design cheat sheet</h2><p>Use the original compact prompts and checklists as a quick review before an interview or design exercise.</p></div>
          <div className="cheatsheet-grid">
            {design.CS.map(([heading, points]) => (
              <article className="cheatsheet-card" key={heading}>
                <h3>{heading}</h3>
                <ul>{points.map((point, index) => <li key={index}>{point}</li>)}</ul>
              </article>
            ))}
          </div>
          <div className="cheatsheet-grid">
            <article className="cheatsheet-card"><h3>Design patterns</h3><ul>{design.HP.map((item) => <li key={item}>{item.replace(/\|/g, ' · ')}</li>)}</ul></article>
            <article className="cheatsheet-card"><h3>SOLID principles</h3><ul>{design.HS.map((item) => <li key={item}>{item.replace(/\|/g, ' · ')}</li>)}</ul></article>
            <article className="cheatsheet-card"><h3>System building blocks</h3><ul>{design.HH.map((item) => <li key={item}>{item.replace(/\|/g, ' · ')}</li>)}</ul></article>
          </div>
        </section>
      )}
    </ModuleShell>
  )
}

export default DesignModule
