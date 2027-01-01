import test from 'node:test'
import assert from 'node:assert/strict'
import { evaluateTechnicalStructure } from '../src/utils/interviewEvaluation.js'

test('offline technical evaluation never invents a correctness score', () => {
  const answer = 'A closure works by retaining lexical bindings after the outer call returns. For example, a counter factory can return a function that updates private state. This is useful for encapsulation, but captured objects can retain memory longer than expected.'
  const result = evaluateTechnicalStructure(answer)
  assert.equal(result.score, null)
  assert.equal(result.breakdown['Core explanation'], true)
  assert.equal(result.breakdown['Concrete example'], true)
  assert.equal(result.breakdown['Trade-off or limitation'], true)
  assert.match(result.explanation, /No technical correctness score/)
})
