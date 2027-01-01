import test from 'node:test'
import assert from 'node:assert/strict'
import gapCoverage from '../src/data/gapCoverage.json' with { type: 'json' }
import devopsCoverage from '../src/data/devopsCoverage.js'
import designCasework from '../src/data/designCasework.js'
import mysqlDeepDives from '../src/data/mysqlDeepDive.js'
import { getDeepStudy } from '../src/utils/deepStudy.js'

test('every gap topic has structured mechanics, comparisons, walkthroughs, and follow-ups', () => {
  const tracks = { ...gapCoverage, devops: devopsCoverage }
  for (const [track, curriculum] of Object.entries(tracks)) {
    for (const topic of curriculum.topics) {
      const study = getDeepStudy(track, topic)
      assert.ok(study.mechanics.length > 100, `${track}:${topic.id} needs mechanics`)
      assert.ok(study.comparison.length >= 2, `${track}:${topic.id} needs a comparison`)
      assert.ok(study.walkthrough.length > 100, `${track}:${topic.id} needs a worked walkthrough`)
      assert.ok(study.followUps.length >= 3, `${track}:${topic.id} needs follow-ups`)
    }
  }
})

test('senior deep dives explain Node scheduling, Angular OnPush, and IAM evaluation', () => {
  const node = getDeepStudy('node-advanced', gapCoverage['node-advanced'].topics.find((topic) => topic.id === 'event-loop'))
  assert.match(node.mechanics, /nextTick queue before continuing with Promise/)
  assert.match(node.mechanics, /poll/)
  assert.match(node.mechanics, /worker pool/)

  const onPushTopic = gapCoverage.angular.topics.find((topic) => topic.id === 'onpush')
  const onPush = getDeepStudy('angular', onPushTopic)
  assert.match(onPush.mechanics, /Zoneless Angular/)
  assert.match(onPush.mechanics, /markForCheck/)
  assert.match(onPush.mechanics, /detectChanges/)

  const iamTopic = gapCoverage.aws.topics.find((topic) => topic.id === 'iam')
  const iam = getDeepStudy('aws', iamTopic)
  assert.match(iam.mechanics, /explicit Deny overrides an Allow/)
  assert.match(iam.mechanics, /permissions boundary/)
  assert.match(iam.walkthrough, /kms:GenerateDataKey/)
})

test('RxJS operators, React memoization, and VPC studies are topic-specific', () => {
  const cases = [
    {
      track: 'angular',
      id: 'operators',
      mechanics: /concatMap queues inner work in order/,
      walkthrough: /Catch an individual request failure inside switchMap/,
      comparison: /exhaustMap/,
    },
    {
      track: 'react',
      id: 'memo',
      mechanics: /useMemo caches the return value/,
      walkthrough: /For a product table/,
      comparison: /React\.memo/,
    },
    {
      track: 'react',
      id: 'memo-component',
      mechanics: /shallow per prop using Object\.is/,
      walkthrough: /React Profiler/,
      comparison: /State colocation/,
    },
    {
      track: 'aws',
      id: 'vpc',
      mechanics: /most specific matching route wins/,
      walkthrough: /per-AZ NAT routes/,
      comparison: /VPC endpoint/,
    },
  ]

  for (const item of cases) {
    const topic = gapCoverage[item.track].topics.find((candidate) => candidate.id === item.id)
    const study = getDeepStudy(item.track, topic)
    const wordCount = `${study.mechanics} ${study.walkthrough} ${study.comparison.flat().join(' ')} ${study.followUps.flat().join(' ')}`.split(/\s+/).length
    assert.ok(wordCount > 250, `${item.track}:${item.id} should provide a substantial bespoke guide`)
    assert.match(study.mechanics, item.mechanics)
    assert.match(study.walkthrough, item.walkthrough)
    assert.match(study.comparison.flat().join(' '), item.comparison)
    assert.doesNotMatch(study.walkthrough, /Use this lab as a worked example/)
  }
})

test('remaining reported weak spots have bespoke answered follow-ups', () => {
  const cases = [
    ['angular', 'subject-types', /ReplaySubject stores a configured number or time window/],
    ['angular', 'cva', /writeValue\(value\) is called by the form/],
    ['react', 'hydration', /Hydration attaches client event handling/],
    ['aws', 'xray', /parent-child segments/],
    ['devops', 'canary', /backward\/forward compatible/],
    ['node-advanced', 'socketio-scale', /Redis adapter/],
  ]

  for (const [track, id, expectedMechanics] of cases) {
    const topic = track === 'devops'
      ? devopsCoverage.topics.find((candidate) => candidate.id === id)
      : gapCoverage[track].topics.find((candidate) => candidate.id === id)
    const study = getDeepStudy(track, topic)
    const content = `${study.mechanics} ${study.walkthrough} ${study.comparison.flat().join(' ')}`
    assert.ok(content.split(/\s+/).length > 250, `${track}:${id} should have a substantive guide`)
    assert.match(content, expectedMechanics)
    assert.ok(study.followUps.length >= 3)
    assert.ok(study.followUps.every(([question, answer]) => question.endsWith('?') && answer.length > 40), `${track}:${id} follow-ups need answers`)
  }
})

test('MySQL index lesson has a worked composite-index plan and interpretation', () => {
  const lesson = mysqlDeepDives['54. Indexes and EXPLAIN']
  assert.ok(lesson.mechanics.join(' ').split(/\s+/).length > 150)
  assert.match(lesson.query, /ORDER BY created_at DESC/)
  assert.match(lesson.index, /customer_id, status, created_at/)
  assert.match(lesson.explain, /type: ref/)
  assert.ok(lesson.comparison.some(([label]) => label === 'EXPLAIN ANALYZE'))
  assert.ok(lesson.followUps.length >= 4)
})

test('MySQL buffer pool lesson explains diagnostics and tuning trade-offs', () => {
  const lesson = mysqlDeepDives['58. Buffer pool and memory tuning']
  assert.ok(lesson.mechanics.join(' ').split(/\s+/).length > 180)
  assert.match(lesson.diagnostics, /Innodb_buffer_pool_reads/)
  assert.match(lesson.walkthrough, /representative peak window/)
  assert.match(lesson.mechanics.join(' '), /cumulative since startup\/reset/)
  assert.ok(lesson.followUps.every(([, answer]) => answer.length > 40))
})

test('all HLD and LLD case studies include a decision walkthrough and senior follow-ups', () => {
  assert.equal(designCasework.length, 7)
  for (const item of designCasework) {
    assert.ok(item.deepDive.walkthrough.length > 200, `${item.id} needs a decision walkthrough`)
    assert.ok(item.deepDive.comparisons.length >= 2, `${item.id} needs alternatives`)
    assert.ok(item.deepDive.followUps.length >= 3, `${item.id} needs follow-ups`)
  }
  const parking = designCasework.find((item) => item.id === 'parking-lot-advanced')
  assert.match(parking.schema, /idempotency_key VARCHAR\(100\) NOT NULL UNIQUE/)
  assert.match(parking.code, /findCompatibleFreeForUpdate/)
  assert.match(parking.code, /provider\.charge/)
})
