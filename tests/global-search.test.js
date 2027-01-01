import test from 'node:test'
import assert from 'node:assert/strict'
import { searchContent } from '../src/utils/searchContent.js'
import behavioralQuestions from '../src/data/behavioralQuestions.json' with { type: 'json' }
import designCasework from '../src/data/designCasework.js'
import devopsCoverage from '../src/data/devopsCoverage.js'
import trackCoverage from '../src/data/gapCoverage.json' with { type: 'json' }
import { topicLab } from '../src/utils/gapLabs.js'
import coding from '../src/data/coding.json' with { type: 'json' }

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

test('global search indexes coding challenges and does not rank unrelated challenges', () => {
  const results = searchContent('Longest Substring', {
    roadmap: emptyRoadmap,
    design: emptyDesign,
    designCasework: [],
    gapCoverage: gaps,
    devopsCoverage,
    behavioralQuestions: [],
    mysql: null,
    coding,
  })
  assert.ok(results.some((result) => result.view === 'coding' && result.title === 'Longest Substring Without Repeats'))
  assert.ok(!results.some((result) => result.view === 'coding' && result.title === 'Two Sum'))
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

test('global search links grouped cache lessons through their original source index', () => {
  const cachePhase = {
    number: 14,
    title: 'Caching',
    topics: Array.from({ length: 99 }, (_, index) => ({
      id: `phase-14-topic-${index}`,
      title: index === 38 ? 'Cache stampede' : `Cache fragment ${index}`,
      markdown: '',
    })),
  }
  const [result] = searchContent('stampede', {
    roadmap: { phases: [cachePhase] },
    design: emptyDesign,
    designCasework: [],
    gapCoverage: {},
    devopsCoverage: { topics: [] },
    behavioralQuestions: [],
    mysql: null,
  })
  assert.equal(result.hash, 'roadmap/14/38')
})

test('framework code labs initialize without evaluating embedded template placeholders', () => {
  const interceptor = topicLab('angular', { id: 'interceptors', title: 'HTTP interceptors' })
  assert.ok(interceptor.code.includes('${token}'))
  assert.match(topicLab('node-advanced', { id: 'streams', title: 'Streams' }).code, /pipeline/)
  assert.match(topicLab('react', { id: 'hook-rules', title: 'Rules of hooks' }).code, /same order/)
  assert.equal(topicLab('react', { id: 'missing-example', title: 'Unmapped concept' }).code, '')
  assert.match(topicLab('react', { id: 'effect-lifecycle', title: 'Effects' }).code, /AbortController/)
})

test('every connected learning-track topic has a concrete code example', () => {
  for (const [track, curriculum] of Object.entries(trackCoverage)) {
    for (const topic of curriculum.topics) {
      assert.ok(topicLab(track, topic).code.length > 40, `${track}/${topic.id} needs a code example`)
    }
  }
  for (const topic of devopsCoverage.topics) {
    assert.ok(topicLab('devops', topic).code.length > 40, `devops/${topic.id} needs a code example`)
  }
})

test('system design casework includes multiple detailed HLD and LLD scenarios', () => {
  assert.equal(designCasework.filter((item) => item.type === 'hld').length, 3)
  assert.equal(designCasework.filter((item) => item.type === 'lld').length, 4)
  assert.ok(designCasework.every((item) => item.requirements && item.capacity && item.api && item.model && item.diagram && item.flow && item.tradeoffs && item.failure && item.code.length >= 80 && item.tests))
})
