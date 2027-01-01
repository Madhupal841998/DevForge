export function extendRoadmapCurriculum(phases, coverage, devops, behavioralQuestions) {
  const additions = [
    ['react', 'React Engineering'],
    ['angular', 'Angular Engineering'],
    ['aws', 'AWS and Cloud Engineering'],
    ['node-advanced', 'Node.js Advanced Engineering'],
  ]

  return [
    ...phases.map((phase) => phase.number === 25 && behavioralQuestions?.length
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
