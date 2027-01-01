import test from 'node:test'
import assert from 'node:assert/strict'
import { searchContent } from '../src/utils/searchContent.js'
import behavioralQuestions from '../src/data/behavioralQuestions.json' with { type: 'json' }
import designCasework from '../src/data/designCasework.js'
import devopsCoverage from '../src/data/devopsCoverage.js'
import { topicLab } from '../src/utils/gapLabs.js'

const emptyRoadmap = { phases: [] }
const emptyDesign = { hld: [], lld: [] }
const gaps = {
  react: { title: 'React Interview Preparation', topics: [{ id: 'hooks', title: 'Hooks deep dive', summary: 'Rules of hooks', answer: 'Use hooks', practice: 'Explain hooks', mistakes: 'Conditional hooks' }] },
  angular: { title: 'Angular Interview Preparation', topics: [{ id: 'rx', title: 'RxJS operators', summary: 'Observable streams', answer: 'Use switchMap', practice: 'Choose RxJS operators', mistakes: 'Nested subscriptions' }] },
  aws: { title: 'AWS', topics: [] },
  'node-advanced': { title: 'Node Advanced', topics: [] },
}
const mysql = { C: [{ s: 'learn', t: 'SQL indexing', b: 'EXPLAIN and query plans' }] }

test('global search matches framework aliases and course metadata', () => {
  const search = (term) => searchContent(term, {
    roadmap: emptyRoadmap,
    design: emptyDesign,
    designCasework,
    gapCoverage: gaps,
    devopsCoverage,
    behavioralQuestions,
    mysql,
  })
  assert.ok(search('Angular').some((result) => result.view === 'angular'))
  assert.ok(search('RxJS').some((result) => result.view === 'angular' && result.title.includes('RxJS')))
  assert.ok(search('hooks').some((result) => result.view === 'react'))
  assert.ok(search('SQL').some((result) => result.view === 'mysql'))
  assert.ok(search('DevOps').some((result) => result.view === 'devops'))
  assert.ok(search('elevator').some((result) => result.hash.includes('elevator-control')))
})

test('global search returns no-match only for terms absent from every index', () => {
  assert.deepEqual(searchContent('qzxv', {
    roadmap: emptyRoadmap,
    design: emptyDesign,
    designCasework,
    gapCoverage: gaps,
    devopsCoverage,
    behavioralQuestions,
    mysql,
  }), [])
})

test('framework code labs initialize without evaluating embedded template placeholders', () => {
  const interceptor = topicLab('angular', { id: 'interceptors', title: 'HTTP interceptors' })
  assert.ok(interceptor.code.includes('${token}'))
  assert.match(topicLab('node-advanced', { id: 'streams', title: 'Streams' }).code, /pipeline/)
  assert.match(topicLab('react', { id: 'effect-lifecycle', title: 'Effects' }).code, /AbortController/)
})

test('system design casework includes multiple detailed HLD and LLD scenarios', () => {
  assert.equal(designCasework.filter((item) => item.type === 'hld').length, 3)
  assert.equal(designCasework.filter((item) => item.type === 'lld').length, 4)
  assert.ok(designCasework.every((item) => item.requirements && item.api && item.model && item.flow && item.tradeoffs && item.failure && item.code && item.tests))
})
