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
  assert.ok(roadmap.phases.every((phase) => phase.topics.length > 0))
})

test('master roadmap contains every phase heading from 0 through 25', async () => {
  const roadmap = JSON.parse(await readFile(path.resolve('src/data/backendRoadmap.json'), 'utf8'))
  for (let number = 0; number <= 25; number += 1) {
    assert.ok(roadmap.phases.some((phase) => phase.number === number), `Missing phase ${number}`)
  }
})
