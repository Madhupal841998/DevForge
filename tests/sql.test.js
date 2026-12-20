import test from 'node:test'
import assert from 'node:assert/strict'
import { getLogicalExecutionStages, splitSqlStatements } from '../src/utils/sql.js'

test('splits statements without breaking quoted semicolons or comments', () => {
  const query = "SELECT 'a;b', `semi;column`; -- ignored ; here\nSELECT \"c;d\" /* ignored ; here */;"
  assert.deepEqual(splitSqlStatements(query), [
    "SELECT 'a;b', `semi;column`",
    '-- ignored ; here\nSELECT "c;d" /* ignored ; here */',
  ])
  assert.deepEqual(splitSqlStatements('SELECT 1; -- trailing ;\n/* comment only */'), ['SELECT 1'])
})

test('identifies CTE and window stages without matching words in strings or comments', () => {
  const stages = getLogicalExecutionStages("WITH c AS (SELECT 'GROUP BY' AS label FROM items) SELECT ROW_NUMBER() OVER (ORDER BY id) FROM c -- HAVING\n")
  assert.deepEqual(stages.filter((stage) => stage.used).map((stage) => stage.label), [
    'WITH (CTE)',
    'FROM / JOIN',
    'WINDOW',
    'SELECT',
    'ORDER BY',
  ])
})
