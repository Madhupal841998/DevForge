import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import path from 'node:path'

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
