const technicalEvidenceChecks = [
  ['Core explanation', /\b(because|means|works|uses|when|purpose|mechanism)\b/i],
  ['Concrete example', /\b(for example|for instance|such as|e\.g\.|in practice)\b|\b\d+\b|```/i],
  ['Reasoning', /\b(because|therefore|so that|which means|as a result)\b/i],
  ['Trade-off or limitation', /\b(however|but|trade.?off|instead of|rather than|limitation|costs?)\b/i],
  ['Failure or edge case', /\b(failure|fail|retry|timeout|edge case|duplicate|outage|recovery|stale)\b/i],
]

export function evaluateTechnicalStructure(answer) {
  const breakdown = Object.fromEntries(
    technicalEvidenceChecks.map(([label, pattern]) => [label, pattern.test(answer)]),
  )
  const missingTerms = technicalEvidenceChecks
    .filter(([label]) => !breakdown[label])
    .map(([label]) => label)

  return {
    score: null,
    breakdown,
    explanation: 'No technical correctness score is assigned offline. This checklist only flags answer structure; compare your explanation with the model answer or use a configured AI evaluator for semantic feedback.',
    missingTerms,
  }
}
