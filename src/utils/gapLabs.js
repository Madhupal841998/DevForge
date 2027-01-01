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
  const examples = {
    react: {
      rendering: `function UserList({ users }) {\n  return users.map(user => <li key={user.id}>{user.name}</li>)\n}\n\n// Stable keys preserve row identity when the list is reordered.`,
      rerenders: `const MemoizedSummary = memo(function Summary({ count }) {\n  return <output>{count} results</output>\n})\n\n// A local state update rerenders its owner; profile before memoizing children.`,
      'effect-loops': `useEffect(() => {\n  const controller = new AbortController()\n  searchUsers(query, { signal: controller.signal }).then(setUsers)\n  return () => controller.abort()\n}, [query])\n// Keep derived values out of state to avoid effect-driven loops.`,
      batching: `function incrementThreeTimes() {\n  setCount(value => value + 1)\n  setCount(value => value + 1)\n  setCount(value => value + 1)\n}`,
      state: `function addItem(item) {\n  setItems(current => [...current, item])\n}\n\nfunction removeItem(id) {\n  setItems(current => current.filter(item => item.id !== id))\n}`,
      'lifting-state': `function SearchPage() {\n  const [query, setQuery] = useState('')\n  return <><SearchBox value={query} onChange={setQuery} />\n    <Results query={query} /></>\n}`,
      memo: `const visibleProducts = useMemo(\n  () => products.filter(product => product.name.includes(query)),\n  [products, query],\n)\n// Profile first; memoization is a performance optimization.`,
      callback: `const save = useCallback((id) => {\n  return api.save(id, formState)\n}, [formState])\n\nreturn <MemoizedRow onSave={save} />`,
      ref: `const inputRef = useRef(null)\n\nreturn <>\n  <input ref={inputRef} />\n  <button onClick={() => inputRef.current?.focus()}>Focus</button>\n</>`,
      'custom-hooks': `function useDebouncedValue(value, delayMs) {\n  const [debounced, setDebounced] = useState(value)\n  useEffect(() => {\n    const timer = setTimeout(() => setDebounced(value), delayMs)\n    return () => clearTimeout(timer)\n  }, [value, delayMs])\n  return debounced\n}`,
      'hook-rules': `function Profile({ userId }) {\n  const [user, setUser] = useState(null)\n  useEffect(() => { loadUser(userId).then(setUser) }, [userId])\n  if (!userId) return <p>Select a user</p>\n  return <h2>{user?.name}</h2>\n}\n// Hooks stay unconditional and in the same order on every render.`,
      context: `const ThemeContext = createContext('light')\n\nfunction App() {\n  return <ThemeContext.Provider value=\"dark\"><Toolbar /></ThemeContext.Provider>\n}\nfunction Toolbar() { return <button className={useContext(ThemeContext)}>Save</button> }`,
      'context-vs-redux': `const selectCartTotal = state =>\n  state.cart.items.reduce((sum, item) => sum + item.price * item.quantity, 0)\n\n// Keep server-owned products in a query cache; use a client store for cart edits.`,
      'server-state': `const query = useQuery({\n  queryKey: ['users', searchTerm],\n  queryFn: ({ signal }) => fetchUsers(searchTerm, { signal }),\n  staleTime: 30_000,\n})\n// Include every response-varying input in the query key.`,
      forms: `function EmailForm() {\n  const [email, setEmail] = useState('')\n  return <input aria-label=\"Email\" value={email}\n    onChange={event => setEmail(event.target.value)} />\n}`,
      'react-hook-form': `const { register, handleSubmit, formState: { errors } } = useForm()\nreturn <form onSubmit={handleSubmit(save)}>\n  <input {...register('email', { required: true })} />\n  {errors.email && <span>Email is required</span>}\n</form>`,
      'memo-component': `const Row = memo(function Row({ user, onSelect }) {\n  return <button onClick={() => onSelect(user.id)}>{user.name}</button>\n})\n// Verify stable props and profile before adding memo.`,
      'lazy-suspense': `const Reports = lazy(() => import('./Reports'))\n\n<Suspense fallback={<ReportsSkeleton />}>\n  <Reports />\n</Suspense>\n// Put an ErrorBoundary nearby so chunk-load failures can recover.`,
      'code-splitting': `const AdminPage = lazy(() => import('./AdminPage'))\n\nconst routes = [{ path: '/admin', element: <Suspense fallback={<PageSkeleton />}><AdminPage /></Suspense> }]\n// Split at feature boundaries and inspect the production bundle.`,
      virtualization: `const start = Math.floor(scrollTop / rowHeight)\nconst visibleCount = Math.ceil(viewportHeight / rowHeight)\nconst rows = items.slice(start, start + visibleCount + 2)\n// Add top/bottom spacer height to preserve scroll position.`,
      profiling: `import { Profiler } from 'react'\n\n<Profiler id=\"results\" onRender={(id, phase, actualDuration) => {\n  metrics.timing('ui.results.render_ms', actualDuration, { phase })\n}}><Results /></Profiler>`,
      'error-boundaries': `class WidgetBoundary extends React.Component {\n  state = { failed: false }\n  static getDerivedStateFromError() { return { failed: true } }\n  render() { return this.state.failed ? <RetryPanel /> : this.props.children }\n}`,
      accessibility: `<label htmlFor=\"email\">Email</label>\n<input id=\"email\" type=\"email\" aria-describedby=\"email-error\" />\n<p id=\"email-error\" role=\"status\">{errorMessage}</p>\n// Preserve keyboard focus and use native controls.`,
      ssr: `export async function getServerSideProps() {\n  const products = await catalog.featured()\n  return { props: { products } }\n}\n// Do not serialize secrets or user-private data into public HTML.`,
      hydration: `const now = new Date().toISOString()\n// Avoid rendering a different value on server and first client pass.\nconst [clientTime, setClientTime] = useState(null)\nuseEffect(() => setClientTime(new Date().toISOString()), [])`,
      'next-data': `export default async function AccountPage() {\n  const account = await getAccountForCurrentUser()\n  return <AccountSummary account={account} />\n}\n// Authorize on the server before reading private account data.`,
      'common-traps': `setItems(current => current.map(item =>\n  item.id === changed.id ? { ...item, name: changed.name } : item\n))\n// Immutable replacement + stable id keys avoids mutated state and row identity bugs.`,
      testing: `test('submits the entered email', async () => {\n  render(<Signup />)\n  await user.type(screen.getByRole('textbox', { name: /email/i }), 'a@b.test')\n  await user.click(screen.getByRole('button', { name: /sign up/i }))\n  expect(await screen.findByText(/welcome/i)).toBeVisible()\n})`,
    },
    angular: {
      'observable-promise': `const user$ = this.http.get<User>('/api/users/42')\n// HttpClient returns a cold Observable; each subscription sends a request.\nuser$.pipe(take(1)).subscribe(user => this.user.set(user))`,
      'subject-types': `private readonly refreshSubject = new Subject<void>()\nreadonly refresh$ = this.refreshSubject.asObservable()\n\nrefresh(): void { this.refreshSubject.next() }\n// Keep writable Subject private; expose only the Observable.`,
      'take-until': `private readonly destroyRef = inject(DestroyRef)\n\nthis.events$.pipe(\n  takeUntilDestroyed(this.destroyRef),\n).subscribe(event => this.handle(event))`,
      'error-handling': `return this.http.get<Result>(url).pipe(\n  retry({ count: 2, delay: (error, retryCount) =>\n    error.status >= 500 ? timer(retryCount * 250) : throwError(() => error)\n  }),\n  catchError(error => of({ kind: 'error', error })),\n)`,
      'change-detection': `@Component({ changeDetection: ChangeDetectionStrategy.OnPush,\n  template: '{{ result$ | async }}' })\nexport class ResultPanel { result$ = inject(SearchService).result$ }\n// AsyncPipe marks its view for checking when a value arrives.`,
      onpush: `@Component({ changeDetection: ChangeDetectionStrategy.OnPush, template: '{{ user().name }}' })\nexport class UserCard { user = input.required<User>() }\n// Replace input objects immutably rather than mutating nested fields.`,
      cdr: `constructor(private readonly cdr: ChangeDetectorRef) {}\n\nhandleExternalCallback(value: Result): void {\n  this.result = value\n  this.cdr.markForCheck()\n}`,
      lifecycle: `export class SearchComponent implements OnInit, OnDestroy {\n  private readonly destroyRef = inject(DestroyRef)\n  ngOnInit() { this.events$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(this.track) }\n  ngOnDestroy() { this.releaseWidget() }\n}`,
      providers: `@Component({ providers: [CheckoutDraftService], template: '<checkout-form />' })\nexport class CheckoutPage {}\n// Component providers scope the draft to this page instance.`,
      signals: `readonly quantity = signal(2)\nreadonly unitPrice = signal(19.5)\nreadonly total = computed(() => this.quantity() * this.unitPrice())\n\nincrease(): void { this.quantity.update(value => value + 1) }`,
      standalone: `@Component({\n  standalone: true,\n  imports: [AsyncPipe, CurrencyPipe],\n  template: '{{ price$ | async | currency }}',\n})\nexport class PriceComponent { price$ = inject(PriceService).price$ }`,
      'lazy-loading': `export const routes: Routes = [\n  { path: 'reports', loadComponent: () => import('./reports.page')\n    .then(module => module.ReportsPage) },\n]`,
      'content-view-child': `@ViewChild('searchBox') searchBox!: ElementRef<HTMLInputElement>\n\nngAfterViewInit(): void {\n  this.searchBox.nativeElement.focus()\n}`,
      forms: `form = new FormGroup({\n  email: new FormControl('', { nonNullable: true, validators: [Validators.email] }),\n})\n\nsubmit(): void {\n  if (this.form.valid) this.account.save(this.form.getRawValue())\n}`,
      'reactive-forms': `this.form = new FormGroup({\n  password: new FormControl('', [Validators.required, Validators.minLength(12)]),\n  confirm: new FormControl('', Validators.required),\n}, { validators: passwordsMatch })\n\nfunction passwordsMatch(group: AbstractControl) {\n  return group.value.password === group.value.confirm ? null : { mismatch: true }\n}`,
      'hot-cold': `const request$ = this.http.get('/api/report')\nrequest$.subscribe(renderHeader)\nrequest$.subscribe(renderBody)\n// A cold HttpClient Observable executes once per subscription; share when appropriate.`,
      zone: `this.ngZone.runOutsideAngular(() => {\n  const id = setInterval(() => {\n    if (shouldPublish()) this.ngZone.run(() => this.tick.update(value => value + 1))\n  }, 16)\n  this.destroyRef.onDestroy(() => clearInterval(id))\n})`,
      'feature-modules': `export const ADMIN_ROUTES: Routes = [{\n  path: '', providers: [AdminFacade],\n  loadComponent: () => import('./admin.page').then(m => m.AdminPage),\n}]\n// Keep feature dependencies and providers close to their route boundary.`,
      'smart-dumb': `@Component({ selector: 'order-row', template: '<button (click)=\"select.emit(order.id)\">{{ order.total }}</button>' })\nexport class OrderRow {\n  order = input.required<Order>()\n  select = output<string>()\n}`,
      'provided-in': `@Injectable({ providedIn: 'root' })\nexport class CatalogApi {\n  private readonly http = inject(HttpClient)\n  list() { return this.http.get<Product[]>('/api/products') }\n}`,
      'route-data': `export const routes: Routes = [{\n  path: 'orders/:id', component: OrderPage,\n  resolve: { order: orderResolver },\n}]\n\nexport const orderResolver: ResolveFn<Order> = route =>\n  inject(OrdersApi).get(route.paramMap.get('id')!)`,
      'template-forms': `<form #f=\"ngForm\" (ngSubmit)=\"save(f.value)\">\n  <input name=\"email\" ngModel required email #email=\"ngModel\">\n  <p *ngIf=\"email.invalid && email.touched\">Enter a valid email</p>\n  <button [disabled]=\"f.invalid\">Save</button>\n</form>`,
      cva: `writeValue(value: string): void { this.value = value ?? '' }\nregisterOnChange(fn: (value: string) => void): void { this.onChange = fn }\nregisterOnTouched(fn: () => void): void { this.onTouched = fn }\nsetDisabledState(disabled: boolean): void { this.disabled = disabled }\n// Implement ControlValueAccessor so the custom field participates in forms.`,
      deferrable: `@defer (on viewport) {\n  <heavy-chart [data]=\"chartData()\" />\n} @placeholder {\n  <chart-skeleton />\n} @error {\n  <p role=\"alert\">Chart could not load.</p>\n}`,
      'angular-react': `const total = computed(() => this.items().reduce((sum, item) => sum + item.price, 0))\nconst items$ = toObservable(this.items)\n\n// Use signals for synchronous view state; keep cancellation/composition in RxJS.`,
      'async-validators': `const uniqueEmail = (api: AccountApi): AsyncValidatorFn => control =>\n  timer(300).pipe(\n    switchMap(() => api.emailAvailable(control.value)),\n    map(available => available ? null : { emailTaken: true }),\n    catchError(() => of({ validationUnavailable: true })),\n  )`,
      guards: `export const signedInGuard: CanActivateFn = () => {\n  const auth = inject(AuthService)\n  const router = inject(Router)\n  return auth.isSignedIn() ? true : router.createUrlTree(['/sign-in'])\n}`,
      ngrx: `export const loadOrders = createEffect((actions$ = inject(Actions), api = inject(OrdersApi)) =>\n  actions$.pipe(ofType(OrdersActions.load), exhaustMap(() => api.list().pipe(\n    map(orders => OrdersActions.loadSuccess({ orders })),\n    catchError(error => of(OrdersActions.loadFailure({ error }))),\n  ))), { functional: true })`,
      performance: `const users$ = this.http.get<User[]>('/api/users').pipe(\n  shareReplay({ bufferSize: 1, refCount: true }),\n)\n// Prefer OnPush, trackBy, and measured lazy boundaries over blind memoization.`,
      testing: `it('shows validation feedback for invalid email', () => {\n  const fixture = TestBed.createComponent(SignupForm)\n  fixture.componentInstance.form.controls.email.setValue('bad')\n  fixture.detectChanges()\n  expect(fixture.nativeElement.textContent).toContain('Enter a valid email')\n})`,
    },
    aws: {
      ec2: `#!/bin/bash\nset -euo pipefail\ninstall -d -o app -g app /srv/api\ninstall -m 0640 /run/secrets/runtime.env /srv/api/.env\nsystemctl restart api\nsystemctl is-active --quiet api`,
      'ecs-fargate': `resource \"aws_ecs_service\" \"api\" {\n  desired_count = 3\n  deployment_minimum_healthy_percent = 100\n  deployment_maximum_percent = 200\n  enable_execute_command = false\n  network_configuration { assign_public_ip = false }\n}`,
      'lambda-boundary': `export const handler = async (event) => {\n  const request = parseAndValidate(event.body)\n  const result = await service.execute(request)\n  return { statusCode: 200, body: JSON.stringify(result) }\n}\n// Keep handler wiring thin; make side effects idempotent.`,
      'elastic-beanstalk': `web: node dist/server.js\n\n# Procfile: bind to the platform-provided port.\n# Configure /ready as the health check and keep secrets in the environment.`,
      asg: `resource \"aws_autoscaling_group\" \"workers\" {\n  min_size = 2\n  desired_capacity = 3\n  max_size = 20\n  health_check_type = \"ELB\"\n  target_group_arns = [aws_lb_target_group.api.arn]\n}`,
      'alb-nlb': `resource \"aws_lb_target_group\" \"api\" {\n  port = 3000\n  protocol = \"HTTP\"\n  vpc_id = var.vpc_id\n  health_check { path = \"/ready\"; matcher = \"200\" }\n  deregistration_delay = 30\n}`,
      's3-presigned': `const command = new PutObjectCommand({\n  Bucket: bucket, Key: \`tenant/\${tenantId}/\${uploadId}\`,\n  ContentType: validatedType,\n})\nconst url = await getSignedUrl(s3, command, { expiresIn: 300 })\n// Enforce size/type again after upload; browser metadata is untrusted.`,
      's3-lifecycle': `{\n  \"Rules\": [{ \"ID\": \"expire-temp\", \"Status\": \"Enabled\",\n    \"Filter\": { \"Prefix\": \"temporary/\" },\n    \"Expiration\": { \"Days\": 7 },\n    \"AbortIncompleteMultipartUpload\": { \"DaysAfterInitiation\": 2 }\n  }]\n}`,
      'read-replicas': `await primary.query('UPDATE accounts SET name = ? WHERE id = ?', [name, id])\nconst fresh = await primary.query('SELECT name FROM accounts WHERE id = ?', [id])\n// Route read-after-write to primary until replica lag is acceptable.`,
      'rds-backups': `aws rds create-db-snapshot --db-instance-identifier prod-db --db-snapshot-identifier restore-drill\naws rds restore-db-instance-from-db-snapshot --db-instance-identifier drill-db --db-snapshot-identifier restore-drill\n./verify-schema.sh drill-db && ./smoke-test.sh drill-db`,
      dynamodb: `await dynamodb.send(new UpdateItemCommand({\n  TableName: table, Key: { pk: { S: accountId } },\n  UpdateExpression: 'SET balance = balance - :amount',\n  ConditionExpression: 'balance >= :amount',\n  ExpressionAttributeValues: { ':amount': { N: String(amount) } },\n}))`,
      elasticache: `const cached = await redis.get(cacheKey)\nif (cached !== null) return JSON.parse(cached)\nconst value = await loadFromDatabase(id)\nawait redis.set(cacheKey, JSON.stringify(value), 'EX', 90)\nreturn value`,
      'security-groups-nacl': `resource \"aws_vpc_security_group_ingress_rule\" \"db_from_app\" {\n  security_group_id = aws_security_group.database.id\n  ip_protocol = \"tcp\"\n  from_port = 5432\n  to_port = 5432\n  referenced_security_group_id = aws_security_group.app.id\n}`,
      route53: `resource \"aws_route53_record\" \"api\" {\n  zone_id = var.zone_id\n  name = \"api.example.com\"\n  type = \"A\"\n  alias { name = aws_lb.api.dns_name; zone_id = aws_lb.api.zone_id; evaluate_target_health = true }\n}`,
      cloudfront: `const cacheControl = isPublicAsset\n  ? 'public, max-age=31536000, immutable'\n  : 'private, no-store'\nresponse.headers.set('Cache-Control', cacheControl)\n// Never publicly cache tenant-private or authorization-varying responses.`,
      eventbridge: `await eventBridge.send(new PutEventsCommand({ Entries: [{\n  Source: 'orders.api', DetailType: 'OrderCreated', EventBusName: busName,\n  Detail: JSON.stringify({ orderId, tenantId }),\n}] }))`,
      ses: `await ses.send(new SendEmailCommand({\n  Source: verifiedSender,\n  Destination: { ToAddresses: [recipient] },\n  Message: { Subject: { Data: subject }, Body: { Text: { Data: body } } },\n  ConfigurationSetName: 'transactional',\n}))`,
      dlq: `const failed = await sqs.send(new ReceiveMessageCommand({\n  QueueUrl: dlqUrl, MaxNumberOfMessages: 10, WaitTimeSeconds: 10,\n}))\nfor (const message of failed.Messages ?? []) {\n  await inspectAndRedrive(message, { maxRedrives: 2 })\n}`,
      'iam': `{\n  \"Version\": \"2012-10-17\",\n  \"Statement\": [{\n    \"Effect\": \"Allow\",\n    \"Action\": [\"s3:GetObject\"],\n    \"Resource\": \"arn:aws:s3:::private-reports/tenant-42/*\"\n  }]\n}\n// Scope role permissions to the specific tenant prefix.`,
      s3: `const command = new PutObjectCommand({\n  Bucket: process.env.UPLOAD_BUCKET,\n  Key: \`tenant/\${tenantId}/\${crypto.randomUUID()}\`,\n  Body: fileStream,\n  ContentType: validatedMimeType,\n  ServerSideEncryption: 'aws:kms',\n})\nawait s3.send(command)`,
      lambda: `export const handler = async (event) => {\n  for (const record of event.Records) {\n    await processIdempotently(record.messageId, record.body)\n  }\n  return { batchItemFailures: [] }\n}\n// Configure partial batch failure reporting for SQS triggers.`,
      'sqs-sns': `const result = await sqs.send(new ReceiveMessageCommand({\n  QueueUrl: queueUrl, WaitTimeSeconds: 20, VisibilityTimeout: 45,\n  MaxNumberOfMessages: 10,\n}))\nfor (const message of result.Messages ?? []) {\n  await handleOnce(message)\n  await sqs.send(new DeleteMessageCommand({ QueueUrl: queueUrl, ReceiptHandle: message.ReceiptHandle }))\n}`,
      'rds-multiaz': `const pool = new Pool({\n  host: process.env.DB_WRITER_ENDPOINT,\n  max: 12, connectionTimeoutMillis: 1500,\n  idleTimeoutMillis: 30000,\n})\n// On failover, discard broken connections and retry idempotent work only.`,
      vpc: `resource \"aws_security_group_rule\" \"app_to_db\" {\n  type = \"ingress\"\n  protocol = \"tcp\"\n  from_port = 5432\n  to_port = 5432\n  source_security_group_id = aws_security_group.app.id\n  security_group_id = aws_security_group.database.id\n}`,
      cloudwatch: `const alarm = {\n  Namespace: 'AWS/RDS', MetricName: 'DatabaseConnections',\n  Dimensions: [{ Name: 'DBInstanceIdentifier', Value: dbId }],\n  Statistic: 'Maximum', Period: 60, EvaluationPeriods: 3,\n  Threshold: connectionLimit * 0.8, ComparisonOperator: 'GreaterThanThreshold',\n}`,
      secrets: `const result = await secretsManager.send(new GetSecretValueCommand({ SecretId: 'prod/db' }))
const dbConfig = JSON.parse(result.SecretString)
await pool.connect(dbConfig)
// Refresh on rotation; never log secret values.`,
      xray: `const subsegment = tracer.getSegment().addNewSubsegment('catalog.lookup')
try { return await catalog.find(id) }
catch (error) { subsegment.addError(error); throw error }
finally { subsegment.close() }`,
      deployment: `aws ecs update-service --cluster prod --service api --force-new-deployment
aws ecs wait services-stable --cluster prod --services api
curl --fail https://api.example.com/ready
./verify-slo.sh production`,
    },
    devops: {
      'linux-processes': `ps -eo pid,ppid,%cpu,%mem,stat,cmd --sort=-%cpu | head
sudo lsof -p "$PID" | head
kill -TERM "$PID"
journalctl -u api --since '-10 min'`,
      'shell-basics': `#!/usr/bin/env bash
set -euo pipefail
build_dir="$(mktemp -d)"
trap 'rm -rf "$build_dir"' EXIT
npm ci
npm test
npm run build`,
      permissions: `install -d -o app -g app -m 0750 /var/lib/api
install -o app -g app -m 0640 /run/secrets/api.env /etc/api/runtime.env
namei -l /etc/api/runtime.env
sudo -u app test -r /etc/api/runtime.env`,
      nginx: `location /api/ {
  proxy_pass http://api_upstream;
  proxy_set_header Host $host;
  proxy_set_header X-Request-ID $request_id;
  proxy_connect_timeout 1s;
  proxy_read_timeout 5s;
}`,
      'docker-images': `FROM node:22-alpine AS runtime
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY dist ./dist
USER node
CMD ["node", "dist/server.js"]`,
      'docker-compose': `services:
  api:
    build: .
    depends_on:
      db: { condition: service_healthy }
  db:
    image: mysql:8
    healthcheck:
      test: ["CMD", "mysqladmin", "ping", "-h", "localhost"]
      interval: 5s
      retries: 10`,
      'container-health': `HEALTHCHECK --interval=10s --timeout=2s --retries=3 \\
  CMD wget -qO- http://127.0.0.1:3000/ready || exit 1
# Readiness controls traffic; liveness should only detect a stuck process.`,
      'ci-pipeline': `name: verify
on: [push, pull_request]
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 22, cache: npm }
      - run: npm ci
      - run: npm test && npm run build`,
      'cd-pipeline': `deploy:
  needs: test
  steps:
    - run: ./deploy.sh "$IMMUTABLE_IMAGE_DIGEST" staging
    - run: ./smoke-test.sh staging
    - run: ./deploy.sh "$IMMUTABLE_IMAGE_DIGEST" production
    - run: ./verify-slo.sh production`,
      'environment-config': `const config = z.object({
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string().url(),
  SESSION_SECRET: z.string().min(32),
}).parse(process.env)
// Validate once at startup and fail fast on missing configuration.`,
      'secrets-ops': `secret=$(secret-tool read prod/api/db)
printf '%s' "$secret" | deploy-tool --secret-stdin DB_URL
unset secret
# Never echo credentials or bake them into an image layer.`,
      'deployment-health': `for attempt in $(seq 1 12); do
  if curl --fail --silent https://api.example.com/ready; then break; fi
  sleep 5
done
./check-error-rate.sh --window 10m
./check-p95.sh --window 10m`,
      'blue-green': `deploy green "$IMAGE_DIGEST"
./smoke-test.sh green
shift-traffic --from blue --to green --weight 100
./verify-slo.sh green || shift-traffic --from green --to blue --weight 100`,
      canary: `if error_rate("canary") > error_rate("stable") + 0.01:
    abort_rollout()
elif requests("canary") >= 5000 and p95("canary") < 250:
    increase_traffic(0.25)
# Compare equivalent cohorts and require a minimum sample.`,
      rollback: `previous=$(deployment current-image api)
deploy api "$CANDIDATE_IMAGE"
if ! ./smoke-test.sh; then
  deploy api "$previous"
  ./verify-slo.sh
  exit 1
fi`,
      autoscaling: `aws application-autoscaling register-scalable-target \\
  --service-namespace ecs --resource-id service/prod/workers \\
  --scalable-dimension ecs:service:DesiredCount --min-capacity 2 --max-capacity 30
# Scale on oldest-message age, with database pool capacity as a hard cap.`,
      cloudwatch: `aws cloudwatch put-metric-alarm \\
  --alarm-name api-5xx-rate --namespace DevForge/API \\
  --metric-name ErrorRate --statistic Average --period 60 \\
  --evaluation-periods 3 --threshold 0.02 \\
  --comparison-operator GreaterThanThreshold --alarm-actions "$ON_CALL_TOPIC"`,
      'backups-restore': `backup-tool restore --snapshot latest --target isolated-drill
./verify-schema.sh isolated-drill
./verify-row-counts.sh isolated-drill
./smoke-test.sh isolated-drill
# Record elapsed restore time against the RTO.`,
      'kubernetes-awareness': `apiVersion: apps/v1
kind: Deployment
metadata: { name: api }
spec:
  replicas: 3
  template:
    spec:
      containers:
        - name: api
          image: example/api:stable
          readinessProbe: { httpGet: { path: /ready, port: 3000 } }
          resources: { requests: { cpu: 100m, memory: 128Mi } }`,
      'incident-rollback': `record_incident_start
freeze_deployments
compare_error_rate --by-version --since 15m
rollback_if_regression_is_release_correlated
verify_slo_recovery
preserve_logs_and_timeline`,
      docker: `FROM node:22-alpine AS runtime\nWORKDIR /app\nCOPY package*.json ./\nRUN npm ci --omit=dev\nCOPY dist ./dist\nUSER node\nCMD [\"node\", \"dist/server.js\"]`,
      'ci-cd': `name: verify\non: [push, pull_request]\njobs:\n  test:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4\n      - uses: actions/setup-node@v4\n        with: { node-version: 22, cache: npm }\n      - run: npm ci\n      - run: npm test && npm run build`,
      kubernetes: `apiVersion: apps/v1\nkind: Deployment\nmetadata: { name: api }\nspec:\n  replicas: 3\n  template:\n    spec:\n      containers:\n        - name: api\n          image: example/api:stable\n          readinessProbe: { httpGet: { path: /ready, port: 3000 } }\n          resources: { requests: { cpu: 100m, memory: 128Mi } }`,
    },
    'node-advanced': {
      pipeline: `import { pipeline } from 'node:stream/promises'

await pipeline(
  createReadStream(inputPath),
  parseCsv(),
  validateRows(),
  createWriteStream(outputPath),
)
// pipeline propagates errors and tears down connected streams.`,
      cluster: `import cluster from 'node:cluster'
import { availableParallelism } from 'node:os'

if (cluster.isPrimary) {
  for (let index = 0; index < availableParallelism(); index += 1) cluster.fork()
} else {
  startHttpServer()
}`,
      'child-process': `const { stdout } = await promisify(execFile)('git', ['rev-parse', 'HEAD'], {
  timeout: 1000, maxBuffer: 64 * 1024,
})
return stdout.trim()
// Use execFile with an argument array; do not concatenate untrusted shell input.`,
      gc: `const before = process.memoryUsage().heapUsed
await runRepresentativeWorkload()
if (global.gc) global.gc()
const retainedBytes = process.memoryUsage().heapUsed - before
metrics.gauge('heap.retained_bytes', retainedBytes)
// Compare repeated workload snapshots; forced GC is not a production fix.`,
      'event-loop-lag': `import { monitorEventLoopDelay } from 'node:perf_hooks'
const histogram = monitorEventLoopDelay({ resolution: 20 })
histogram.enable()
setInterval(() => {
  metrics.gauge('event_loop.p99_ms', histogram.percentile(99) / 1e6)
  histogram.reset()
}, 10_000).unref()`,
      profiling: `import { Session } from 'node:inspector'
const session = new Session()
session.connect()
session.post('Profiler.enable')
session.post('Profiler.start')
// Stop after a bounded representative workload and inspect the CPU profile.`,
      timeouts: `const controller = new AbortController()
const timer = setTimeout(() => controller.abort(new Error('upstream timeout')), 800)
try { return await fetch(url, { signal: controller.signal }) }
finally { clearTimeout(timer) }`,
      'circuit-breaker': `const breaker = new CircuitBreaker(callUpstream, {
  timeout: 800, errorThresholdPercentage: 50,
  resetTimeout: 5000, rollingCountTimeout: 10000,
})
return breaker.fire(request)
// Bound retries separately; a breaker is not itself a retry policy.`,
      'socketio-scale': `const io = new Server(httpServer, {
  transports: ['websocket'],
  connectionStateRecovery: { maxDisconnectionDuration: 120_000 },
})
io.adapter(createAdapter(pubClient, subClient))
// Use sticky sessions if long-polling is enabled behind multiple nodes.`,
      'jwt-refresh': `const refresh = await db.transaction(async tx => {
  const token = await tx.refreshTokens.consumeOnce(hash(presentedToken))
  if (!token || token.expiresAt < new Date()) throw new UnauthorizedError()
  return tx.refreshTokens.rotate(token.userId, randomToken(), token.familyId)
})
// Reuse of a rotated token revokes its whole token family.`,
      rbac: `function authorize(user, action, resource) {
  return user.roles.some(role => policies[role]?.allows(action, resource))
}
if (!authorize(actor, 'invoice:read', invoice)) throw new ForbiddenError()
// Check ownership/tenant scope on the resource, not only the route.`,
      'rate-limiting': `const key = \`limit:\${tenantId}:\${Math.floor(Date.now() / 1000)}\`
const count = await redis.incr(key)
if (count === 1) await redis.expire(key, 1)
if (count > limit) throw new TooManyRequestsError()
// Use an atomic script if increment + expiry must be indivisible.`,
      security: `const origin = new URL(request.headers.origin || '')
if (!allowedOrigins.has(origin.origin)) throw new ForbiddenError()
const user = await authenticate(request)
await authorizeTenant(user, resource.tenantId)
// Apply request-body limits and validate before persistence.`,
      'helmet-validation': `app.use(helmet())
app.use(express.json({ limit: '100kb' }))
app.post('/users', validate(createUserSchema), async (req, res) => {
  res.status(201).json(await users.create(req.validatedBody))
})
// Validate shape and size at the boundary; never trust client headers.`,
      'incident-debugging': `const window = { from: deployTime - 300_000, to: Date.now() }
const symptoms = await metrics.compare({ window, dimensions: ['version', 'route'] })
if (symptoms.regressionVersion === releaseId) await pauseOrRollback(releaseId)
await verifyRecoveryAgainstSlo()
// Preserve the timeline and avoid unrelated changes during mitigation.`,
      'event-loop': `import { monitorEventLoopDelay } from 'node:perf_hooks'\nconst delay = monitorEventLoopDelay({ resolution: 20 })\ndelay.enable()\nsetInterval(() => {\n  metrics.gauge('node.event_loop_delay.p99_ms', delay.percentile(99) / 1e6)\n  delay.reset()\n}, 10_000).unref()`,
      'worker-threads': `const worker = new Worker(new URL('./hash-worker.js', import.meta.url), {\n  workerData: { filePath },\n})\nworker.once('message', ({ digest }) => resolve(digest))\nworker.once('error', reject)\nworker.once('exit', code => { if (code !== 0) reject(new Error(\`Worker exited \${code}\`)) })`,
      'async-context': `const requestContext = new AsyncLocalStorage()\n\nfunction withRequestId(requestId, handler) {\n  return requestContext.run({ requestId }, handler)\n}\n\nfunction log(message) {\n  logger.info({ requestId: requestContext.getStore()?.requestId, message })\n}`,
      'error-handling': `process.on('unhandledRejection', error => {\n  logger.fatal({ error }, 'unhandled rejection; initiating shutdown')\n  server.close(() => process.exit(1))\n})\n// Prefer handling errors at request/job boundaries; this is last-resort safety.`,
      'memory-leaks': `const active = new Map()\nfunction watch(socket) {\n  const onClose = () => active.delete(socket.id)\n  active.set(socket.id, onClose)\n  socket.once('close', onClose)\n}\n// Bound maps and remove listeners when their owning resource ends.`,
    },
  }
  return labs[track]?.[topic.id] || {
    code: examples[track]?.[topic.id] || '',
    diagram: `${topic.title} -> implement the practice prompt -> assert behavior -> test the stated edge case`,
  }
}
