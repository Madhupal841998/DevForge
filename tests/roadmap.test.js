import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import {
  extendRoadmapCurriculum,
  getRoadmapTopicProgress,
  rebalanceRoadmapPhases,
  resolveRoadmapTopicIndex,
} from '../src/utils/roadmapCurriculum.js'
import gapCoverage from '../src/data/gapCoverage.json' with { type: 'json' }
import devopsCoverage from '../src/data/devopsCoverage.js'
import behavioralQuestions from '../src/data/behavioralQuestions.json' with { type: 'json' }

test('roadmap corpus has the master guide and all detailed phase ranges', async () => {
  const roadmap = JSON.parse(await readFile(path.resolve('src/data/backendRoadmap.json'), 'utf8'))
  assert.equal(roadmap.phases.length, 26)
  assert.equal(roadmap.interviewBank.length, 51)
  assert.equal(roadmap.mockRounds.length, 6)
  assert.equal(roadmap.rapidFire.length, 65)
  assert.deepEqual(roadmap.mockRounds.map((round) => round.questions.length), [6, 5, 4, 1, 1, 2])
  assert.equal(roadmap.rapidFire[64].question, "What's backpressure, and name two mechanisms that implement it.")
  assert.ok(roadmap.phases.every((phase) => phase.topics.length > 0))
  assert.equal(roadmap.phases[14].title, 'Caching')
  assert.equal(roadmap.phases[21].title, 'DevOps and Cloud')
  const closureFollowUp = roadmap.interviewBank.find((topic) => topic.title === 'Closure').followUps[0]
  assert.equal(closureFollowUp.question, 'Is each closure\'s captured variable shared or separate per call?')
  assert.match(closureFollowUp.answer, /Separate per invocation/)
})

test('master roadmap contains every phase heading from 0 through 25', async () => {
  const roadmap = JSON.parse(await readFile(path.resolve('src/data/backendRoadmap.json'), 'utf8'))
  for (let number = 0; number <= 25; number += 1) {
    assert.ok(roadmap.phases.some((phase) => phase.number === number), `Missing phase ${number}`)
  }
})

test('caching sections are grouped without losing source lessons or old deep links', async () => {
  const source = JSON.parse(await readFile(path.resolve('src/data/backendRoadmap.json'), 'utf8'))
  const phases = rebalanceRoadmapPhases(source.phases)
  const caching = phases.find((phase) => phase.number === 14)
  assert.equal(caching.topics.length, 13)
  assert.deepEqual(caching.topics.flatMap((topic) => topic.sourceIndexes), Array.from({ length: 99 }, (_, index) => index))
  assert.equal(resolveRoadmapTopicIndex(phases, 14, 38), 3)
  assert.match(caching.topics[3].markdown, /Cache Stampede/)
  assert.equal(getRoadmapTopicProgress({}, caching.topics[1]), undefined)
  assert.equal(getRoadmapTopicProgress({ 'phase-14-topic-21': { status: 'completed' } }, caching.topics[1]).status, 'in_progress')
  assert.equal(getRoadmapTopicProgress({ 'phase-14-group-17': { status: 'completed' } }, caching.topics[1]).status, 'completed')
  assert.equal(phases.find((phase) => phase.number === 11).topics.length, 7)
  assert.equal(phases.find((phase) => phase.number === 4).topics.length, 8)
})

test('expanded roadmap brings framework, operations, and behavioral topics into the roadmap', async () => {
  const source = JSON.parse(await readFile(path.resolve('src/data/backendRoadmap.json'), 'utf8'))
  const curriculum = extendRoadmapCurriculum(source.phases, gapCoverage, devopsCoverage, behavioralQuestions)
  assert.equal(curriculum.length, 30)
  assert.equal(curriculum.find((phase) => phase.number === 21).topics.length, 20)
  assert.equal(curriculum.find((phase) => phase.number === 25).topics.length, 14)
  assert.equal(curriculum.find((phase) => phase.track === 'react').topics.length, 30)
  assert.equal(curriculum.find((phase) => phase.track === 'angular').topics.length, 30)
  assert.equal(curriculum.find((phase) => phase.track === 'aws').topics.length, 26)
  assert.equal(curriculum.find((phase) => phase.track === 'node-advanced').topics.length, 20)
  assert.equal(curriculum.find((phase) => phase.number === 14).topics.length, 13)
})

test('interview gap curriculum covers React, Angular, AWS and Node', async () => {
  const gaps = JSON.parse(await readFile(path.resolve('src/data/gapCoverage.json'), 'utf8'))
  assert.equal(gaps.react.topics.length, 30)
  assert.equal(gaps.angular.topics.length, 30)
  assert.ok(gaps.aws.topics.length >= 25)
  assert.equal(gaps['node-advanced'].topics.length, 20)
  for (const track of Object.values(gaps)) {
    assert.ok(track.title)
    assert.ok(track.topics.every((topic) => topic.id && topic.title && topic.summary && topic.answer && topic.mistakes && topic.practice))
  }
})
