import { useMemo, useState } from 'react'
import { Button, Icon } from '../components/Shared'
import { readStored, saveProgress, SearchInput } from '../components/ModuleShell'

export function LearningPath({ lessons, onPractice, completed, onComplete, bookmarks, onBookmark }) {
  const [search, setSearch] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const visible = useMemo(() => lessons.map((lesson, index) => ({ lesson, index })).filter(({ lesson }) => {
    const needle = search.trim().toLowerCase()
    return !needle || `${lesson[0]} ${lesson[1]}`.toLowerCase().includes(needle)
  }), [lessons, search])
  const selected = visible.find(({ index }) => index === activeIndex) || visible[0]

  if (!selected) return <div className="empty-state"><Icon name="search" /><b>No learning units match.</b></div>
  const [title, description, exercises] = selected.lesson
  const lessonKey = String(selected.index)

  return (
    <div className="curriculum-layout">
      <aside className="topic-list" aria-label="Coding learning path">
        <SearchInput value={search} onChange={setSearch} placeholder="Search learning units" />
        <div className="topic-links">
          {visible.map(({ lesson, index }) => (
            <button type="button" className={`topic-link ${index === selected.index ? 'active' : ''}`} key={index} onClick={() => setActiveIndex(index)}>
              <span>{completed.includes(String(index)) ? '✓' : String(index + 1).padStart(2, '0')}</span>
              <b>{lesson[0]}</b>
            </button>
          ))}
        </div>
      </aside>
      <section className="curriculum-content">
        <article className="lesson-card large">
          <div className="card-toolbar">
            <span className="lesson-type">Guided lesson {selected.index + 1} of {lessons.length}</span>
            <button type="button" className={`bookmark ${bookmarks.includes(title) ? 'saved' : ''}`} onClick={() => onBookmark(title)} aria-label={bookmarks.includes(title) ? 'Remove lesson bookmark' : 'Bookmark lesson'}><Icon name="bookmark" size={16} /></button>
          </div>
          <h2>{title}</h2><p className="lead-copy">{description}</p>
          <div className="complete-row">
            <span>{completed.includes(lessonKey) ? 'Learning unit completed' : 'Mark this unit as reviewed'}</span>
            <Button variant="primary-button" onClick={() => onComplete(lessonKey)}>{completed.includes(lessonKey) ? 'Completed ✓' : 'Mark complete'}</Button>
          </div>
        </article>
        <div className="lesson-exercise-list">
          <div className="section-heading compact"><div><p className="eyebrow">Practice in this unit</p><h2>{exercises.length} exercises</h2></div></div>
          {exercises.map((item, index) => (
            <article className="lesson-exercise" key={`${item[2]}-${index}`}>
              <div><div className="card-toolbar"><b>{item[2]}</b><span className={`difficulty ${item[1].toLowerCase()}`}>{item[1]}</span></div><p>{item[3]}</p></div>
              <Button onClick={() => onPractice(item)}>{item[0] === 'DSA' ? 'Open editor' : 'Practice'} <span>→</span></Button>
            </article>
          ))}
        </div>
      </section>
    </div>
  )
}

export function PatternLibrary({ patterns, bookmarks, onBookmark }) {
  const [search, setSearch] = useState('')
  const visible = useMemo(() => patterns.filter((pattern) => `${pattern[0]} ${pattern[2]} ${pattern[3]} ${pattern[4]}`.toLowerCase().includes(search.trim().toLowerCase())), [patterns, search])
  return (
    <div className="pattern-library">
      <div className="pattern-library-toolbar"><SearchInput value={search} onChange={setSearch} placeholder="Search patterns" /><span>{visible.length} of {patterns.length} patterns</span></div>
      <div className="pattern-library-grid">
        {visible.map((pattern, index) => (
          <article className="pattern-entry" key={`${pattern[0]}-${index}`}>
            <div className="card-toolbar">
              <div><span className="eyebrow">Pattern {String(index + 1).padStart(2, '0')}</span><h2>{pattern[0]}</h2></div>
              <button type="button" className={`bookmark ${bookmarks.includes(`pattern:${pattern[0]}`) ? 'saved' : ''}`} onClick={() => onBookmark(`pattern:${pattern[0]}`)} aria-label={bookmarks.includes(`pattern:${pattern[0]}`) ? 'Remove pattern bookmark' : 'Bookmark pattern'}><Icon name="bookmark" size={16} /></button>
            </div>
            <div className="pattern-tags">{pattern[1].map((tag, tagIndex) => <span key={tagIndex}>{tag}</span>)}</div>
            <p className="concept-box"><b>Use it when</b><br />{pattern[2]}</p>
            <p>{pattern[3]}</p>
            <p><b>Example:</b> {pattern[4]}</p>
            <pre><code>{pattern[4]}</code></pre>
            <span className="pattern-complexity">{pattern[5]}</span>
          </article>
        ))}
        {!visible.length && <div className="empty-state"><Icon name="search" /><b>No patterns match your search.</b></div>}
      </div>
    </div>
  )
}

export function QuickQuiz({ questions }) {
  const [index, setIndex] = useState(0)
  const [answers, setAnswers] = useState(() => readStored('devforge-coding-quiz-answers', {}))
  const question = questions[index]
  const options = question[1].split('|').filter(Boolean)
  const selected = answers[index]
  const score = Object.entries(answers).filter(([questionIndex, answer]) => answer === questions[Number(questionIndex)][2]).length
  const finished = Object.keys(answers).length === questions.length

  const answerQuestion = (optionIndex) => {
    if (selected !== undefined) return
    const next = { ...answers, [index]: optionIndex }
    setAnswers(next)
    localStorage.setItem('devforge-coding-quiz-answers', JSON.stringify(next))
    if (Object.keys(next).length === questions.length) saveProgress()
  }

  const reset = () => {
    setAnswers({})
    setIndex(0)
    localStorage.removeItem('devforge-coding-quiz-answers')
  }

  return (
    <section className="quick-quiz-layout">
      <div className="quick-quiz-intro">
        <p className="eyebrow">Concept check</p><h2>Knowledge quiz</h2>
        <p>Review key data-structure, algorithm, and design concepts. Each answer includes the original explanation.</p>
        <div className="quiz-progress"><span>Question {index + 1} of {questions.length}</span><b>{score} correct</b></div>
        <div className="progress-track"><span style={{ width: `${(Object.keys(answers).length / questions.length) * 100}%` }} /></div>
      </div>
      {finished ? (
        <div className="assessment-card quiz-final-score">
          <p className="eyebrow">Complete</p><h2>Your score: {score} / {questions.length}</h2>
          <p>Review any explanations above by stepping through the quiz again.</p>
          <Button variant="primary-button" onClick={reset}>Retake quiz</Button>
        </div>
      ) : (
        <article className="assessment-card quiz-question-card">
          <div className="card-toolbar"><span className="lesson-type">Question {index + 1}</span><span>{question[0]}</span></div>
          <h3>{question[0]}</h3>
          <div className="quiz-options">
            {options.map((option, optionIndex) => {
              const isAnswered = selected !== undefined
              const isCorrect = optionIndex === question[2]
              const state = isAnswered && isCorrect ? 'correct' : isAnswered && selected === optionIndex ? 'wrong' : ''
              return <button type="button" className={state} key={`${option}-${optionIndex}`} disabled={isAnswered} onClick={() => answerQuestion(optionIndex)}>{option}</button>
            })}
          </div>
          {selected !== undefined && <p className={`quiz-feedback ${selected === question[2] ? 'correct-text' : 'wrong-text'}`}>{selected === question[2] ? '✓ Correct. ' : '× Not quite. '}{question[3]}</p>}
          <div className="quiz-actions">
            <Button onClick={() => setIndex((value) => (value - 1 + questions.length) % questions.length)}>← Previous</Button>
            {selected !== undefined && <Button variant="primary-button" onClick={() => setIndex((value) => (value + 1) % questions.length)}>Next question →</Button>}
          </div>
        </article>
      )}
    </section>
  )
}
