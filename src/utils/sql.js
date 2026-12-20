export function splitSqlStatements(sql) {
  const statements = []
  let start = 0
  let quote = ''
  let lineComment = false
  let blockComment = false
  const addStatement = (value) => {
    const statement = value.trim()
    if (statement && maskSqlStringsAndComments(statement).trim()) statements.push(statement)
  }

  for (let index = 0; index < sql.length; index += 1) {
    const character = sql[index]
    const next = sql[index + 1]

    if (lineComment) {
      if (character === '\n') lineComment = false
      continue
    }

    if (blockComment) {
      if (character === '*' && next === '/') {
        blockComment = false
        index += 1
      }
      continue
    }

    if (quote) {
      if (character === '\\') {
        index += 1
      } else if (character === quote) {
        if (next === quote) index += 1
        else quote = ''
      }
      continue
    }

    if (character === "'" || character === '"' || character === '`') {
      quote = character
    } else if (character === '-' && next === '-' && (!sql[index + 2] || /\s/.test(sql[index + 2]))) {
      lineComment = true
      index += 1
    } else if (character === '#') {
      lineComment = true
    } else if (character === '/' && next === '*') {
      blockComment = true
      index += 1
    } else if (character === ';') {
      addStatement(sql.slice(start, index))
      start = index + 1
    }
  }

  addStatement(sql.slice(start))
  return statements
}

export function maskSqlStringsAndComments(sql) {
  const characters = sql.split('')
  let quote = ''
  let lineComment = false
  let blockComment = false

  for (let index = 0; index < characters.length; index += 1) {
    const character = characters[index]
    const next = characters[index + 1]

    if (lineComment) {
      if (character === '\n') lineComment = false
      else characters[index] = ' '
      continue
    }

    if (blockComment) {
      characters[index] = ' '
      if (character === '*' && next === '/') {
        characters[index + 1] = ' '
        blockComment = false
        index += 1
      }
      continue
    }

    if (quote) {
      characters[index] = ' '
      if (character === '\\') {
        if (characters[index + 1] !== undefined) characters[index + 1] = ' '
        index += 1
      } else if (character === quote) {
        if (next === quote) {
          characters[index + 1] = ' '
          index += 1
        } else {
          quote = ''
        }
      }
      continue
    }

    if (character === "'" || character === '"' || character === '`') {
      quote = character
      characters[index] = ' '
    } else if (character === '-' && next === '-' && (!characters[index + 2] || /\s/.test(characters[index + 2]))) {
      lineComment = true
      characters[index] = ' '
      characters[index + 1] = ' '
      index += 1
    } else if (character === '#') {
      lineComment = true
      characters[index] = ' '
    } else if (character === '/' && next === '*') {
      blockComment = true
      characters[index] = ' '
      characters[index + 1] = ' '
      index += 1
    }
  }

  return characters.join('')
}

export function getLogicalExecutionStages(sql) {
  const query = maskSqlStringsAndComments(sql)
  const stages = [
    ['WITH (CTE)', /^\s*WITH\b/i],
    ['FROM / JOIN', /\b(FROM|JOIN)\b/i],
    ['ON', /\bON\b/i],
    ['WHERE', /\bWHERE\b/i],
    ['GROUP BY', /\bGROUP\s+BY\b/i],
    ['HAVING', /\bHAVING\b/i],
    ['WINDOW', /\bWINDOW\b|\bOVER\s*\(/i],
    ['SELECT', /\bSELECT\b/i],
    ['DISTINCT', /\bDISTINCT\b/i],
    ['UNION', /\bUNION\b/i],
    ['ORDER BY', /\bORDER\s+BY\b/i],
    ['LIMIT / OFFSET', /\b(LIMIT|OFFSET)\b/i],
  ]

  return stages.map(([label, matcher]) => ({ label, used: matcher.test(query) }))
}
