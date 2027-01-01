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

const bufferPool = {
  mechanics: [
    'InnoDB stores table and index pages in the buffer pool, its main memory cache. A logical read first looks for the page in memory; a miss requires a physical read from storage. This is why a query can be slow even when its plan looks reasonable: the working set may not fit in memory, pages may be evicted, or storage latency may dominate.',
    'The buffer pool uses an LRU-style list with a midpoint insertion strategy. Newly read pages are not always promoted as highly valuable as repeatedly used pages, which helps reduce one-time scans evicting the frequently used working set. Dirty pages are modified in memory and later flushed; checkpoints and background flushing balance recovery requirements with write throughput. Increasing pool size does not directly fix slow queries, lock waits, poor indexes, or CPU saturation.',
    'Size the pool against the effective working set and total memory budget, not a universal percent of host RAM. Account for the operating system, other processes/containers, per-connection buffers, temporary tables, replication, and peak concurrency. On dedicated database hosts the pool can consume a large share; in containers or shared hosts preserve headroom to avoid OS swapping or OOM kills.',
    'Status counters are cumulative since startup/reset, so take deltas over a representative interval. A rough logical-read hit ratio is 1 - delta Innodb_buffer_pool_reads / delta Innodb_buffer_pool_read_requests. For example, 1,200 physical reads over 10,000,000 logical requests is about 99.988%; that ratio alone is not a service-level success criterion. Inspect latency, physical reads, working-set churn, dirty-page pressure, and storage saturation together.'
  ],
  diagnostics: `SHOW GLOBAL STATUS LIKE 'Innodb_buffer_pool_reads';
SHOW GLOBAL STATUS LIKE 'Innodb_buffer_pool_read_requests';
SHOW GLOBAL STATUS LIKE 'Innodb_buffer_pool_pages_data';
SHOW GLOBAL STATUS LIKE 'Innodb_buffer_pool_pages_dirty';
SHOW VARIABLES LIKE 'innodb_buffer_pool_size';
SHOW VARIABLES LIKE 'innodb_buffer_pool_instances';`,
  comparison: [
    ['Buffer pool read requests', 'Logical page requests served by InnoDB; sample counter deltas, not the lifetime total.'],
    ['Buffer pool reads', 'Pages that had to be read from storage; compare deltas over the same workload window.'],
    ['Dirty pages', 'Modified cached pages awaiting flush; sustained growth can signal write/flush pressure, not simply insufficient cache size.'],
    ['Per-connection buffers', 'Some memory is allocated per active operation/connection; multiplying generous settings by peak concurrency can exhaust RAM.']
  ],
  walkthrough: 'Measure a representative peak window before tuning and record query latency, physical read rate, buffer-pool counters, dirty pages, disk latency, and memory pressure. If reads from storage and query latency rise together after a working-set increase while CPU and query plans remain healthy, estimate the hot data/index footprint and available host headroom. Increase innodb_buffer_pool_size conservatively, restart/apply according to the supported MySQL version and deployment, warm the workload, and compare the same metrics. If latency stays high with few physical reads, investigate plans, locks, CPU, and concurrency instead.',
  followUps: [
    ['Why is a 99.9% hit ratio not proof the buffer pool is correctly sized?', 'A small number of misses can still be concentrated on latency-critical queries, and the ratio can hide an unsuitable workload window or physical storage bottleneck. Correlate with latency and read rates.'],
    ['What does a growing dirty-page count suggest?', 'Pages are being modified faster than they are flushed or checkpointed; inspect write workload, flushing, storage capacity/latency, and checkpoint pressure before increasing cache size.'],
    ['Why not allocate nearly all RAM to the buffer pool?', 'The OS, connection work, temporary operations, agents, and other services need memory; swapping or OOM can destabilize the database more than cache misses.'],
    ['What is the right way to compare status counters?', 'Capture before/after values over the same representative interval and compute deltas; counters are cumulative and may reset on restart.']
  ]
}

export default {
  '54. Indexes and EXPLAIN': indexesAndExplain,
  '58. Buffer pool and memory tuning': bufferPool
}
