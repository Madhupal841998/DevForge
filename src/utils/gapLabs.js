export function topicLab(track, topic) {
  const labs = {
    react: {
      'effect-lifecycle': { code: `useEffect(() => {\n  const controller = new AbortController()\n  fetch('/api/users', { signal: controller.signal })\n    .then(handleUsers)\n  return () => controller.abort()\n}, [])`, diagram: 'Component render -> useEffect -> subscribe/fetch -> cleanup on unmount' },
      'stale-clousure': { code: `setCount(current => current + 1)\n\n// interval remains safe:\nconst id = setInterval(() => {\n  setCount(current => current + 1)\n}, 1000)`, diagram: 'Old callback -> stale value | functional update -> latest value' },
      'server-state': { code: `const users = useQuery({\n  queryKey: ['users'],\n  queryFn: () => fetch('/api/users').then(r => r.json())\n})\n\n// On mutation success:\nqueryClient.invalidateQueries({ queryKey: ['users'] })`, diagram: 'UI -> query key -> cache -> network -> invalidation -> refetch' },
    },
    angular: {
      operators: { code: `search$.pipe(\n  debounceTime(300),\n  distinctUntilChanged(),\n  switchMap(term => this.api.search(term)),\n  takeUntilDestroyed(this.destroyRef)\n).subscribe(...)`, diagram: 'typing -> debounce -> switchMap -> previous HTTP cancellation -> latest response' },
      onpush: { code: `@Component({\n  changeDetection: ChangeDetectionStrategy.OnPush,\n  template: '{{ users().length }}'\n})\nexport class UsersComponent { users = input<User[]>([]) }`, diagram: 'Immutable input/signal -> mark dirty -> OnPush check -> template' },
      interceptors: { code: `export const authInterceptor: HttpInterceptorFn = (req, next) =>\n  next(req.clone({ setHeaders: { Authorization: \`Bearer \${token}\` } }))`, diagram: 'HTTP request -> interceptor -> auth header -> server -> response' },
    },
    aws: {
      vpc: { code: `ALB (public subnet)\n  -> ECS tasks (private subnet)\n  -> RDS (isolated subnet)\n\nSG: ALB 443 -> ECS 3000 -> RDS 3306`, diagram: 'Internet -> ALB -> private app subnet -> private DB subnet' },
      'sqs-sns': { code: `order.created\n  -> SNS topic\n  -> SQS email\n  -> SQS fulfillment\n\nEach consumer: receive -> validate -> process -> delete (or retry/DLQ)`, diagram: 'Producer -> SNS fan-out -> queues -> workers -> DLQ' },
      'rds-multiaz': { code: `App -> primary RDS\n             <synchronous replication>\n          standby RDS\n\nRetries: verify connection; do not duplicate writes; use idempotency`, diagram: 'Primary -> standby | failover -> DNS -> primary' },
    },
    'node-advanced': {
      streams: { code: `await pipeline(\n  createReadStream('input.csv'),\n  csvTransform(),\n  createGzip(),\n  createWriteStream('input.csv.gz')\n)`, diagram: 'read stream -> transform -> gzip -> write stream; backpressure controls each stage' },
      'graceful-shutdown': { code: `process.once('SIGTERM', async () => {\n  server.close(async () => {\n    await drainJobs()\n    await db.end()\n    process.exit(0)\n  })\n})`, diagram: 'SIGTERM -> stop intake -> drain requests/jobs -> close pool -> exit' },
      'connection-pools': { code: `const pool = mysql.createPool({\n  connectionLimit: 20,\n  acquireTimeout: 5000,\n  waitForConnections: true\n})`, diagram: 'request -> pool acquire -> bounded connection -> query -> return to pool' },
    },
  }
  return labs[track]?.[topic.id] || {
    code: `// Practical lab: ${topic.title}\n// 1. State the requirement and invariants.\n// 2. Implement the smallest example.\n// 3. Add one failure, retry, timeout, or edge-case test.\n// 4. Measure before and after.`,
    diagram: `Requirement -> ${topic.title} -> failure/edge case -> observability -> trade-off`,
  }
}
