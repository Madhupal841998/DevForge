import { rebalanceRoadmapPhases } from './roadmapCurriculum.js'

const trackEntries = [
  { track: 'react', title: 'React', terms: ['hooks', 'components', 'rendering', 'state'] },
  { track: 'angular', title: 'Angular', terms: ['rxjs', 'observables', 'change detection', 'forms', 'dependency injection'] },
  { track: 'aws', title: 'AWS', terms: ['cloud', 'ec2', 's3', 'rds', 'iam'] },
  { track: 'devops', title: 'DevOps', terms: ['docker', 'ci cd', 'deployment', 'linux', 'cloudwatch'] },
  { track: 'node-advanced', title: 'Node Advanced', terms: ['node', 'nodejs', 'streams', 'event loop'] },
  { track: 'mysql', title: 'MySQL', terms: ['sql', 'database', 'query', 'mysql'] },
]

function stringsFrom(value) {
  if (typeof value === 'string') return [value.replace(/<[^>]*>/g, ' ')]
  if (Array.isArray(value)) return value.flatMap(stringsFrom)
  if (value && typeof value === 'object') return Object.values(value).flatMap(stringsFrom)
  return []
}

function queryMatches(query, text) {
  const normalizedQuery = query.toLowerCase().replace(/[^a-z0-9+#.]+/g, ' ').trim()
  const normalizedText = text.toLowerCase().replace(/[^a-z0-9+#.]+/g, ' ')
  if (normalizedText.includes(normalizedQuery)) return true
  const terms = normalizedQuery.split(/\s+/).filter(Boolean)
  return terms.length > 0 && terms.every((term) => normalizedText.includes(term))
}

export function searchContent(query, { roadmap, design, designCasework, gapCoverage, devopsCoverage, behavioralQuestions, mysql, coding }) {
  const needle = query.trim()
  if (needle.length < 2) return []

  const results = []
  const add = (result, text) => {
    if (queryMatches(needle, text)) results.push(result)
  }

  trackEntries.forEach(({ track, title, terms }) => {
    const data = track === 'mysql' ? mysql : track === 'devops' ? devopsCoverage : gapCoverage[track]
    add({
      type: title,
      title: `${title} learning track`,
      detail: data?.title || `${title} topics and practice`,
      view: track,
      hash: track,
    }, `${title} ${terms.join(' ')} ${data ? stringsFrom(data).join(' ') : ''}`)
  })

    const codingChallenges = coding ? [
      ...(coding.D || []),
      ...(coding.P || []),
      ...(coding.L || []),
      ...(coding.H || []),
      ...(coding.Q || []),
      ...(coding.T || []).flatMap((lesson) => lesson[2] || []),
    ] : []
    codingChallenges
      .filter((item, index, all) => all.findIndex((candidate) => candidate[2] === item[2]) === index)
      .forEach((item) => {
        add({
          type: 'Coding',
          title: item[2],
          detail: `${item[0]} · ${item[1]} challenge`,
          view: 'coding',
          hash: 'coding',
        }, `${item[2]} ${item[3]} ${item[4]} ${item[5]} ${item[0]}`)
      })

  rebalanceRoadmapPhases(roadmap?.phases || []).forEach((phase) => {
    phase.topics.forEach((topic, topicIndex) => {
      add({
        type: 'Roadmap',
        title: topic.title,
        detail: phase.title,
        view: 'roadmap',
        hash: `roadmap/${phase.number}/${topic.sourceIndexes?.[0] ?? topicIndex}`,
      }, `${phase.title} ${topic.title} ${topic.markdown}`)
    })
  })

  Object.entries(gapCoverage || {}).forEach(([track, data]) => {
    data.topics.forEach((topic) => {
      add({
        type: data.title.split(' ')[0],
        title: topic.title,
        detail: data.title,
        view: track,
        hash: `${track}/${topic.id}`,
      }, `${topic.title} ${topic.summary} ${topic.answer} ${topic.practice} ${topic.mistakes}`)
    })
  })

  ;['hld', 'lld'].forEach((type) => {
    design?.[type]?.forEach((topic) => {
      add({
        type: type.toUpperCase(),
        title: topic.title,
        detail: 'System design studio',
        view: type,
        hash: `${type}/${topic.id}/topics`,
      }, `${topic.title} ${topic.text} ${topic.html}`)
    })
  })

  designCasework?.forEach((item) => {
    add({
      type: item.type.toUpperCase(),
      title: item.title,
      detail: 'Deep system design case study',
      view: item.type,
      hash: `${item.type}/case-${item.id}/casework`,
    }, stringsFrom(item).join(' '))
  })

  if (mysql) {
    stringsFrom(mysql).forEach((text) => {
      add({
        type: 'MySQL',
        title: 'MySQL lessons and challenges',
        detail: 'MySQL Lab',
        view: 'mysql',
        hash: 'mysql',
      }, text)
    })
  }

  behavioralQuestions?.forEach((item, index) => {
    add({
      type: 'Behavioral',
      title: item.question,
      detail: 'STAR interview practice',
      view: 'roadmap',
      hash: `roadmap/25/${4 + index}`,
    }, `${item.question} ${item.modelAnswer} ${item.followUps?.map((followUp) => followUp.question).join(' ') || ''}`)
  })

  const deduplicated = [...new Map(results.map((result) => [`${result.view}:${result.hash}:${result.title}`, result])).values()]
  return deduplicated
    .sort((left, right) => Number(right.title.toLowerCase().includes(needle.toLowerCase())) - Number(left.title.toLowerCase().includes(needle.toLowerCase())))
}
