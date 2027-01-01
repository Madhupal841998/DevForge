const cacheLessonGroups = [
  { title: 'Caching foundations and decision principles', start: 0, end: 17 },
  { title: 'Cache loading and write strategies', start: 17, end: 26 },
  { title: 'TTL, eviction, and invalidation', start: 26, end: 38 },
  { title: 'Cache failure modes and stampede prevention', start: 38, end: 47 },
  { title: 'Redis fundamentals and Node.js integration', start: 47, end: 54 },
  { title: 'Cache keys, serialization, and security', start: 54, end: 59 },
  { title: 'Distributed locks and coordination', start: 59, end: 68 },
  { title: 'Consistency and read-your-writes', start: 68, end: 74 },
  { title: 'HTTP caching and conditional requests', start: 74, end: 79 },
  { title: 'Cache observability and metrics', start: 79, end: 84 },
  { title: 'Resilience, operations, and cache decisions', start: 84, end: 90 },
  { title: 'Build and operate caching projects', start: 90, end: 95 },
  { title: 'Caching review and design exercises', start: 95, end: 99 },
]

export function rebalanceRoadmapPhases(phases) {
  return phases.map((phase) => {
    if (phase.number !== 14 || phase.topics.length !== 99) return phase
    return {
      ...phase,
      topics: cacheLessonGroups.map((group) => {
        const sourceTopics = phase.topics.slice(group.start, group.end)
        const sourceIndexes = sourceTopics.map((_, index) => group.start + index)
        return {
          id: `phase-14-group-${group.start}`,
          title: group.title,
          source: sourceTopics[0].source,
          sourceIndexes,
          markdown: sourceTopics.map((topic) => topic.markdown).join('\n\n---\n\n'),
        }
      }),
    }
  })
}

export function resolveRoadmapTopicIndex(phases, phaseNumber, sourceIndex) {
  const phase = phases.find((item) => item.number === phaseNumber)
  if (!phase) return sourceIndex
  const groupedIndex = phase.topics.findIndex((topic) => topic.sourceIndexes?.includes(sourceIndex))
  return groupedIndex < 0 ? sourceIndex : groupedIndex
}

export function roadmapTopicHashIndex(phase, topicIndex) {
  return phase.topics[topicIndex]?.sourceIndexes?.[0] ?? topicIndex
}

export function getRoadmapTopicProgress(progress, topic) {
  if (!topic) return undefined
  if (progress[topic.id]) return progress[topic.id]
  if (!topic.sourceIndexes) return undefined
  const legacy = topic.sourceIndexes
    .map((index) => progress[`phase-14-topic-${index}`])
    .filter(Boolean)
  if (!legacy.length) return undefined
  const latest = legacy.slice().sort((left, right) => (right.updatedAt || '').localeCompare(left.updatedAt || ''))[0]
  return {
    ...latest,
    status: legacy.length === topic.sourceIndexes.length && legacy.every((item) => item.status === 'completed')
      ? 'completed'
      : 'in_progress',
  }
}

export function extendRoadmapCurriculum(phases, coverage, devops, behavioralQuestions) {
  const balancedPhases = rebalanceRoadmapPhases(phases)
  const additions = [
    ['react', 'React Engineering'],
    ['angular', 'Angular Engineering'],
    ['aws', 'AWS and Cloud Engineering'],
    ['node-advanced', 'Node.js Advanced Engineering'],
  ]

  return [
    ...balancedPhases.map((phase) => phase.number === 25 && behavioralQuestions?.length
      ? {
          ...phase,
          topics: [
            ...phase.topics,
            ...behavioralQuestions.map((item, index) => ({
              id: `phase-25-behavioral-${index}`,
              title: item.question,
              source: 'behavioralQuestions.json',
              markdown: [
                `## ${item.question}`,
                '',
                `**STAR answer framework:** ${item.modelAnswer}`,
                '',
                `**Follow-up:** ${item.followUps?.[0]?.question || 'What did you learn?'}`,
                '',
                `**Avoid:** ${item.redFlags}`,
              ].join('\n'),
            })),
          ],
        }
      : phase.number === 21 && devops?.topics?.length
        ? {
            ...phase,
            topics: devops.topics.map((topic, index) => ({
              id: `phase-21-topic-${index}`,
              title: topic.title,
              source: 'devopsCoverage.js',
              markdown: [
                `## ${topic.title}`,
                '',
                `**In brief:** ${topic.summary}`,
                '',
                `**Interview answer:** ${topic.answer}`,
                '',
                `**Common trap:** ${topic.mistakes}`,
                '',
                `**Practice:** ${topic.practice}`,
              ].join('\n'),
            })),
          }
        : phase),
    ...additions.map(([track, title], index) => {
      const source = coverage[track]
      const number = phases.length + index
      return {
        id: `phase-${number}`,
        number,
        title,
        fallbackName: title,
        track,
        topics: source.topics.map((topic, topicIndex) => ({
          id: `phase-${number}-topic-${topicIndex}`,
          title: topic.title,
          source: 'gapCoverage.json',
          markdown: [
            `## ${topic.title}`,
            '',
            `**In brief:** ${topic.summary}`,
            '',
            `**Interview answer:** ${topic.answer}`,
            '',
            `**Common trap:** ${topic.mistakes}`,
            '',
            `**Practice:** ${topic.practice}`,
          ].join('\n'),
        })),
      }
    }),
  ]
}
