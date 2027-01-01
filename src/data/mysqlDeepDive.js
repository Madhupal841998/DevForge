const indexesAndExplain = {
  mechanics: [
    'InnoDB secondary indexes are B-trees ordered by their indexed columns. A lookup descends the tree to a matching key range; a secondary-index leaf also contains the primary-key value, which InnoDB uses to locate the clustered row when the query needs columns outside the secondary index.',
    'A composite index (customer_id, status, created_at) is ordered lexicographically. Equality predicates on customer_id and status narrow the range, and created_at can then provide the requested ordering. The leftmost-prefix rule means the same index can support customer_id and customer_id plus status, but generally cannot seek efficiently by status alone. Once a range condition is used on an earlier key part, later parts have more limited use for further range narrowing, so design the order from real predicates and ordering.',
    'Indexes trade read work for storage and write work: inserts, updates, and deletes must maintain every affected index. Selectivity and statistics affect the optimizer choice; an index that exists is not automatically cheaper than a table scan. Keep composite indexes aligned with high-value query shapes and remove redundant indexes only after checking workload and constraints.'
  ],
  query: `SELECT id, created_at, status
FROM orders
WHERE customer_id = 42
  AND status = 'paid'
ORDER BY created_at DESC
LIMIT 10;`,
  index: 'CREATE INDEX idx_orders_customer_status_created\n  ON orders (customer_id, status, created_at);',
  explain: `EXPLAIN
id: 1
select_type: SIMPLE
table: orders
type: ref
possible_keys: idx_orders_customer_status_created
key: idx_orders_customer_status_created
rows: 10
Extra: Using where; Using index`,
  explainNotes: 'This is a representative plan, not a guaranteed literal output: row estimates, key_len, and Extra depend on schema, data distribution, MySQL version, and statistics. type=ref indicates a non-unique equality lookup; rows is an estimate, not the actual number visited. Using index indicates this SELECT can be satisfied from the chosen index (the InnoDB secondary leaf carries the primary key). No filesort in Extra is evidence that the index ordering can serve the requested order; verify with the actual plan for the target version. The in-browser playground runs SQLite, so this MySQL EXPLAIN output is for study and cannot be executed there as-is.',
  comparison: [
    ['EXPLAIN', 'Estimates the chosen plan without executing the SELECT; inspect access type, selected key, estimated rows, and extra operations.'],
    ['EXPLAIN ANALYZE', 'Executes the SELECT and reports actual timing/row counts per iterator as well as estimates; compare actual rows with estimates to find cardinality errors or unexpectedly expensive steps.'],
    ['type=ALL', 'Full table scan. It may be reasonable for a tiny table or a query returning most rows, but investigate it for a selective large-table lookup.'],
    ['type=ref / range', 'Index equality or range access. Still inspect rows, filtering, lookups, sorting, and total measured latency; an index name alone does not prove efficiency.']
  ],
  followUps: [
    ['Why is (customer_id, status, created_at) preferred for this query?', 'The first two predicates are equality conditions and the trailing time column can supply ordering within that equality range. Validate data selectivity and the exact plan.'],
    ['Would (status, customer_id, created_at) also work?', 'For this exact pair of equality predicates it may produce a usable range, but choose the leading key based on the broader workload, selectivity, prefix queries, and other consumers.'],
    ['What does a large gap between estimated and actual rows suggest?', 'Statistics or data distribution may be stale or skewed; inspect ANALYZE TABLE, histograms where appropriate, and predicate correlation before adding another index.'],
    ['When can this index make the system worse?', 'Every write maintains it and it consumes buffer-pool and storage space; a low-value or duplicate index can increase write latency and operational cost. Benchmark read and write paths.']
  ]
}

export default {
  '54. Indexes and EXPLAIN': indexesAndExplain
}
