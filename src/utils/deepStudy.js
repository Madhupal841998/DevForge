const guides = {
  'react:memo': {
    mechanics: [
      'React.memo wraps a function component and can skip rendering it when its incoming props compare equal to the previous render. By default, the comparison is shallow per prop using Object.is: two objects with the same fields but different references are different, while the same object reference compares equal. It is a performance optimization, not a semantic guarantee that React will never render the component.',
      'A memoized child can still render because its own state changed, a context it reads changed, or React chose to render it. A parent render with a newly created object, array, callback, or JSX child often defeats the default comparison. Stabilize a prop only when profiling shows that the child work matters: useMemo for a costly stable value and useCallback for a callback whose identity is part of the boundary. Do not freeze application state merely to preserve a reference.',
      'Memoization works best when the component boundary has stable, minimal props and expensive child work. If the component is cheap, the shallow comparison can cost as much as rendering. Custom comparators must compare every prop that affects output or behavior; ignoring a callback change can preserve a stale closure. React Compiler can automatically optimize many components in supported configurations, so check project setup before adding manual memoization broadly.',
      'A common list pattern passes a stable item and stable event callback to a memoized row. If each row receives a new wrapper object or inline callback on every parent render, shallow equality fails and all rows render. First measure with the React Profiler, then fix the identity that actually changes instead of wrapping every component.'
    ],
    comparison: [
      ['React.memo', 'Can skip a parent-driven render when all incoming props compare equal; local state and consumed context still update the component.'],
      ['useMemo', 'Caches a calculated value between renders while dependencies remain equal; useful when calculation cost or prop identity is material.'],
      ['useCallback', 'Caches a function identity while dependencies remain equal; useful when passing it across a measured memoized boundary or using it as a dependency.'],
      ['State colocation', 'Often removes the unnecessary parent render entirely and is simpler than adding memoization around a broad tree.']
    ],
    walkthrough: 'Use the React Profiler on a searchable product list and confirm the parent updates on each keystroke. If each row renders expensive charts, wrap ProductRow in memo and pass product plus onSelect. Keep products stable unless product data changes; define onSelect with useCallback only if its dependency list is stable and the Profiler confirms it was invalidating rows. If rows still render, inspect changing props and context. Verify behavior when product data, selection, and callback dependencies change; a custom comparator must not hide any of those changes.',
    followUps: [
      ['Why does React.memo not stop a context-driven render?', 'The component subscribes to that context; a changed context value is an independent reason to render, even when props compare equal.'],
      ['When can a custom comparator cause a correctness bug?', 'If it ignores a prop that changes rendered output or a callback that captures new state, React can keep displaying stale data or invoke stale behavior.'],
      ['How do you decide whether to memoize a component?', 'Use the Profiler to establish repeated expensive renders, identify which prop identity changes, make the smallest boundary stable, and compare the profile after the change.']
    ]
  },
  'angular:operators': {
    mechanics: [
      'Flattening operators define what happens when an outer Observable (such as user actions) emits while work from a previous emission is still active. The choice is a concurrency and cancellation policy, not just syntax. switchMap unsubscribes from the prior inner subscription and observes the newest one; mergeMap runs multiple inner subscriptions concurrently; concatMap queues inner work in order; exhaustMap ignores new outer emissions until the current inner completes.',
      'Unsubscription is not universal rollback. Angular HttpClient requests are generally aborted when their subscription is canceled, but a server may already have processed a mutation. For create/payment/save operations, client cancellation does not prove that the side effect did not happen; use idempotency keys and server-side state transitions where duplicate effects matter.',
      'mergeMap concurrency can be bounded with its concurrency parameter, but completion order may differ from input order. concatMap preserves order while allowing its queue to grow if production is faster than processing. exhaustMap is useful for suppressing repeated submit clicks, but it deliberately discards emissions while busy. switchMap is suited to latest-value reads such as typeahead, where older results are no longer relevant.',
      'Place debounceTime and distinctUntilChanged before switchMap for search to reduce requests; put catchError inside the projected request when one failed request should not terminate the outer search stream. Keep takeUntilDestroyed downstream to end the composed subscription with the component lifecycle.'
    ],
    comparison: [
      ['switchMap', 'Latest wins; cancels the previous inner subscription. Good for search/read requests where stale results are unwanted.'],
      ['mergeMap', 'Run concurrently; completion order can vary. Good for independent work, with explicit concurrency limits when needed.'],
      ['concatMap', 'Queue and run one at a time in input order. Good for ordered writes, but the backlog can grow under sustained overload.'],
      ['exhaustMap', 'Ignore new outer values while one inner operation is active. Good for duplicate-submit suppression, not for events that must all be processed.']
    ],
    walkthrough: 'For a typeahead, emit query changes, debounce briefly, remove duplicate terms, then switchMap each term to HttpClient search. If “cat” is still in flight when “cater” arrives, unsubscribe from the cat request and render only the latest result. Catch an individual request failure inside switchMap and return a visible error-state value so the outer stream remains able to process the next term. For a payment submit, do not copy this pattern blindly: ignoring or canceling a client request cannot reverse a payment already accepted by the server.',
    followUps: [
      ['Why can catchError after switchMap stop future searches?', 'It handles the error at the outer composed stream; if it replaces the stream with a one-shot fallback, the original outer subscription may complete. Catch inside the projection to isolate each request failure.'],
      ['When is concatMap dangerous?', 'When arrivals exceed processing rate, queued inner work can accumulate without bound and cause long delays or memory pressure.'],
      ['Does switchMap guarantee that an old server-side write did not happen?', 'No. It cancels the client subscription/request where supported; the server may already have committed. Use idempotency and authoritative server state for mutations.']
    ]
  },
  'aws:vpc': {
    mechanics: [
      'A VPC is a regional, logically isolated IPv4/IPv6 network with a CIDR range. Subnets are AZ-scoped slices of that range. Each subnet is associated with a route table; the most specific matching route wins, and a route target determines where matching traffic is sent. A subnet is not public merely because of its name or because an instance has a public address.',
      'A public IPv4 subnet normally has a route to an Internet Gateway (IGW), and the resource needs a public IPv4 address or other supported public addressing plus security rules for direct internet communication. A private application subnet has no direct IGW route. For outbound IPv4 internet access, its route commonly targets a NAT Gateway placed in a public subnet; the NAT subnet itself needs an IGW route. NAT allows initiated outbound connections and their return traffic, not unsolicited inbound connections to private tasks.',
      'Deploy NAT per AZ when availability and cross-AZ data cost matter: if one AZ-local NAT fails, workloads in another AZ can retain egress. Private workloads that only need AWS services can use appropriate VPC endpoints (gateway endpoints for supported services such as S3/DynamoDB, interface endpoints for many others) to avoid public internet egress. DNS resolution, security groups, NACLs, and endpoint policies remain separate parts of reachability and authorization.',
      'A common three-tier design puts the load balancer in public subnets, application tasks in private subnets, and the database in isolated/private subnets with no general internet route. Security groups express workload-to-workload permissions: clients to ALB listener, ALB to app target, and app to database port. Routes establish a possible network path; security controls and service policies still decide whether the connection/request is allowed.'
    ],
    comparison: [
      ['Public subnet', 'Associated route table has a route to an IGW; resources also need suitable public addressing and security rules for internet reachability.'],
      ['Private subnet with NAT egress', 'No direct IGW route for instances; outbound IPv4 internet traffic is translated by NAT in a public subnet.'],
      ['Isolated subnet', 'No general internet route; use private service connectivity/endpoints where required and keep dependencies explicit.'],
      ['VPC endpoint', 'Private path to supported AWS services; endpoint type, route/policy, DNS, and security group rules must match the service and access pattern.']
    ],
    walkthrough: 'For an ALB → ECS → RDS application, attach the ALB to public subnets across AZs with an IGW route. Put ECS tasks in private subnets; permit inbound app traffic only from the ALB security group. Put RDS in DB subnets and permit its port only from the ECS security group. Add per-AZ NAT routes only if tasks need outbound internet access; otherwise prefer required VPC endpoints. Check each subnet route table, DNS, NACL return ports, security groups, and RDS subnet-group/AZ placement when a connection fails.',
    followUps: [
      ['Does a public subnet make every resource inside it internet-accessible?', 'No. A route to an IGW is only one part; the resource needs public addressing and permissive-enough security controls, and the service must listen on that path.'],
      ['What fails if private subnets in two AZs share one NAT Gateway?', 'The NAT becomes a single-AZ egress dependency and cross-AZ traffic can add cost/latency; per-AZ NAT improves failure isolation at additional fixed cost.'],
      ['When can a VPC endpoint replace NAT?', 'When the workload only needs supported AWS services reachable through that endpoint; arbitrary public internet destinations still need an egress design.']
    ]
  },
  'react:effect-lifecycle': {
    mechanics: [
      'Render must stay pure: React may render more than once, and a render is not proof that its DOM was committed. Effects run after commit to synchronize with something outside React, such as a subscription, timer, browser API, or network request.',
      'For each effect, identify its external resource, the reactive values it reads, and the inverse operation that releases that resource. Cleanup runs before a changed effect is set up again and when the component unmounts. In development Strict Mode, React deliberately performs an extra setup/cleanup cycle to expose effects that are not safely reversible.',
      'Fetching is synchronization too, but cancellation alone does not guarantee that an already-resolved response cannot overwrite newer state. Abort obsolete requests or use a request identity, and let a server-state library own caching, deduplication, and refetch policy when those concerns are needed.'
    ],
    comparison: [
      ['Effect', 'Synchronize after commit with an external system; include every reactive value used.'],
      ['Render calculation', 'Derive display values directly during render; do not mirror them into state with an effect.'],
      ['Event handler', 'Perform work caused by a specific user action in that handler rather than inferring the action from a later render.']
    ],
    walkthrough: 'The AbortController belongs to this effect instance. A dependency change or unmount invokes cleanup, aborting its request; the next setup gets a fresh controller. If the API client does not honor AbortSignal, also guard state writes with a request sequence so a slower, older response cannot win.',
    followUps: [
      ['Why can an effect run twice in development?', 'Strict Mode checks that setup and cleanup are symmetric. Do not suppress the second setup with a ref; make the synchronization safe to repeat.'],
      ['When should a value be an effect dependency?', 'Whenever the effect reads a reactive prop, state value, or component-local function/value that can differ on a later render. Restructure the code if a dependency is accidental.'],
      ['How do you prevent stale search results?', 'Cancel the previous request and/or compare a monotonically increasing request ID before committing the result. Test out-of-order completion.']
    ]
  },
  'angular:onpush': {
    mechanics: [
      'OnPush is a subtree-checking strategy, not a promise that a component is checked only when an input changes. Angular can schedule a check when a new input value is supplied, an event runs in the component subtree, an async-pipe emission arrives, a signal read by the template changes, or code explicitly marks the view.',
      'Immutable updates make input change detection observable: replacing an object reference communicates a new value, while mutating a nested property leaves the reference unchanged. Prefer typed inputs, immutable state transitions, and signals/computed values for local derivation. AsyncPipe both marks the view when values arrive and disposes its subscription.',
      'Zoneless Angular still updates views when Angular receives a recognized notification such as a signal update, an input change, or markForCheck. Removing Zone.js does not mean change detection disappears; it makes notification boundaries more explicit and avoids relying on broad async monkey-patching.',
      'ChangeDetectorRef.markForCheck schedules an OnPush view to be checked in a future change-detection pass. detectChanges performs a local check immediately and is appropriate only when the caller deliberately controls timing, such as a detached view. Calling it from every subscription can hide an unclear state boundary and cause redundant work.'
    ],
    comparison: [
      ['Immutable input / signal update', 'Changes the observable state boundary; Angular can schedule the affected view.'],
      ['markForCheck()', 'Marks a view for a future normal pass; use for an imperative notification that Angular does not otherwise see.'],
      ['detectChanges()', 'Checks this view immediately; reserve for an intentionally local or detached-view strategy.'],
      ['Nested object mutation', 'May keep the same input reference and fail to communicate that the child should refresh.']
    ],
    walkthrough: 'For a large user list, keep the input reference stable until the list actually changes, then replace it with a new array. If an imperative WebSocket callback writes component state outside Angular notification APIs, update a signal or call markForCheck. In zoneless mode, test the same path without assuming Zone.js will trigger a global check.',
    followUps: [
      ['Why can mutating an input leave the child stale?', 'The object identity remains unchanged, so the parent has not communicated a new input value to the OnPush boundary.'],
      ['How do markForCheck and detectChanges differ?', 'One schedules the view for a normal future pass; the other checks the view synchronously at the call site.'],
      ['What changes in zoneless Angular?', 'The notification sources must be explicit and supported; signals, input updates, events, and markForCheck remain ways to notify Angular.']
    ]
  },
  'angular:cdr': {
    mechanics: [
      'ChangeDetectorRef operates on a view. markForCheck marks an OnPush view as needing work during a future change-detection run; it does not synchronously render the view. detectChanges checks the view and its children immediately, so it changes the timing and can expose re-entrancy or ordering assumptions.',
      'detach removes a view from normal checks; detectChanges can then be called intentionally at a controlled cadence, and reattach restores normal participation. This can help a very high-frequency visualization, but only if stale display intervals are acceptable and all teardown paths are handled.',
      'Before using the API, identify why the view was not notified. A signal, AsyncPipe, or framework event often expresses the state change more clearly than manual checking. In zoneless applications, make the notification explicit rather than using repeated synchronous checks as a substitute.'
    ],
    comparison: [
      ['markForCheck()', 'Notify the next regular pass; preferred for most OnPush updates.'],
      ['detectChanges()', 'Run a synchronous local check; use for controlled rendering boundaries.'],
      ['detach()/reattach()', 'Opt out of regular checks and later restore them; requires explicit lifecycle ownership.']
    ],
    walkthrough: 'For a WebSocket-driven chart, store the latest data in a signal and let the view update through the signal notification. If profiling shows that a detached view is necessary, batch incoming points and call detectChanges at a bounded interval; stop the interval and reattach or destroy the view during teardown.',
    followUps: [
      ['A service callback updates a field but the OnPush view stays stale. What is the first fix?', 'Prefer a signal or observable consumed by AsyncPipe; otherwise markForCheck at the integration boundary.'],
      ['Why is detectChanges in every subscription callback risky?', 'It forces synchronous work per emission, can repeat checks unnecessarily, and obscures whether the view was notified correctly.'],
      ['What should a detached-view test cover?', 'Update cadence, teardown, reattachment, and whether a late callback can touch a destroyed view.']
    ]
  },
  'aws:iam': {
    mechanics: [
      'Authorization begins with an authenticated principal and a specific action, resource, and request context. AWS evaluates applicable policies for that request; a policy is not a general-purpose grant detached from the principal, target resource, or conditions.',
      'An explicit Deny overrides an Allow. For the common same-account identity-policy path, an applicable Allow is required and must survive constraints such as a permissions boundary, session policy, and organization service control policy. These limiting policies form ceilings; they do not independently grant access. Conditions can further narrow a statement using context such as source VPC, tags, or MFA.',
      'Resource-based policies add another policy source and have principal-specific evaluation nuances, particularly for role sessions. Cross-account access normally requires the trusting account to allow the external principal and the caller side to permit assuming/using that access. Diagnose the exact principal and request context rather than assuming one attached policy decides the result.',
      'For an ECS task writing objects, use a task role with only the required S3 action and bucket/prefix, then check bucket policy, encryption-key permissions, organization controls, and request conditions. Prefer temporary role credentials over long-lived IAM user keys.'
    ],
    comparison: [
      ['Identity policy', 'Attached to a user, group, or role; describes actions that principal may perform.'],
      ['Resource policy', 'Attached to a resource; describes which principals may access it and under what conditions.'],
      ['Permissions boundary / session policy / SCP', 'Limits the maximum permissions available; an Allow here alone does not grant the action.'],
      ['Explicit Deny', 'Overrides otherwise matching Allows and is the first thing to find in a denied request.']
    ],
    walkthrough: 'For s3:PutObject to arn:aws:s3:::uploads/team-a/report.csv, verify the task role is the actual caller, its identity policy permits PutObject on the intended prefix, and no explicit Deny or boundary/SCP/session restriction blocks it. If a bucket policy requires TLS, a VPC endpoint, or a principal tag, confirm the request context satisfies that condition. If SSE-KMS is used, separately verify the key policy and kms:GenerateDataKey permission.',
    followUps: [
      ['Does a permissions boundary grant permissions?', 'No. It defines a maximum set that identity-based permissions cannot exceed.'],
      ['Why can S3 PutObject succeed but an SSE-KMS upload fail?', 'S3 authorization and KMS authorization are distinct; the caller and key policy must permit the required KMS operation.'],
      ['How do you debug AccessDenied safely?', 'Use the exact role/session ARN, action, resource ARN, region, and condition context; inspect explicit denies and policy ceilings before broadening access.']
    ]
  },
  'aws:security-groups-nacl': {
    mechanics: [
      'A security group is a stateful allow-list attached to network interfaces. Return traffic for an allowed connection is tracked, so a response does not need a mirrored inbound rule. Security groups have no deny rules; effective access is the union of applicable allows across attached groups.',
      'A network ACL is a stateless subnet boundary with ordered allow and deny rules. Both request and response directions need matching rules, including ephemeral client ports. A subnet NACL can therefore block traffic even when security groups permit it.',
      'Use layered rules to express different boundaries: ALB security group allows internet HTTPS, application security group allows the application port only from the ALB group, and database security group allows its database port only from the application group. NACLs are useful for coarse subnet-level controls, not as a replacement for workload-specific groups.'
    ],
    comparison: [
      ['Security group', 'Stateful, interface-level, allow rules; reference another security group to express workload relationships.'],
      ['Network ACL', 'Stateless, subnet-level, ordered allow/deny rules; include return-path ephemeral ports.']
    ],
    walkthrough: 'For ALB → ECS → RDS, allow inbound 443 to the ALB from intended clients; allow the ECS target port only from the ALB security group; allow the RDS port only from the ECS security group. Then inspect route tables, NACL request and return rules, DNS, and the listener/target health when diagnosing a timeout.',
    followUps: [
      ['The request reaches RDS but the reply times out. What differs between SG and NACL behavior?', 'Security groups track return traffic; a stateless NACL needs the response direction and ephemeral port range allowed.'],
      ['Why reference a source security group instead of an app subnet CIDR?', 'It scopes ingress to interfaces carrying that group as the workload scales or moves within the network.'],
      ['What proves a network path is working?', 'Check route tables, security groups, NACLs, DNS resolution, listener/target health, and flow logs in the direction of the failed connection.']
    ]
  },
  'node-advanced:event-loop': {
    mechanics: [
      'JavaScript callbacks execute to completion on a Node.js isolate. A Promise does not move CPU-heavy JavaScript to another thread: while a synchronous loop or expensive callback runs, the event loop cannot service another socket, timer, or request on that isolate.',
      'At a high level, libuv advances through timers, pending callbacks, idle/prepare, poll (I/O), check (setImmediate), and close callbacks. Timers become eligible after a threshold; they are not precise alarms. When poll has no work, the loop may wait for I/O or advance toward check/timers depending on pending work.',
      'After a callback, Node drains the nextTick queue before continuing with Promise/other microtasks, then proceeds through event-loop work. Recursive process.nextTick can starve I/O because it keeps replenishing a higher-priority queue. Promise callbacks are microtasks too, but nextTick has Node-specific priority; do not teach their relative order as interchangeable.',
      'Inside an I/O callback, setImmediate is scheduled for the check phase and normally runs before a newly scheduled timer callback. At top level, setTimeout(fn, 0) versus setImmediate(fn) ordering can vary with timing and Node/libuv version. The worker pool handles selected native operations (for example many filesystem and crypto tasks); it does not make arbitrary JavaScript parallel.'
    ],
    comparison: [
      ['process.nextTick()', 'Node-specific queue drained before Promise microtasks after the current operation; recursive use can starve I/O.'],
      ['Promise.then / queueMicrotask', 'Microtasks run after the current stack; they are not a worker thread and can also delay later I/O if recursively flooded.'],
      ['setImmediate()', 'Runs in the check phase, notably after poll/I/O work.'],
      ['setTimeout(fn, 0)', 'Runs when its timer threshold is eligible; it is not guaranteed to run immediately or before setImmediate at top level.']
    ],
    walkthrough: 'In an I/O callback, schedule one nextTick, one resolved Promise, one setImmediate, and one zero-delay timer. The current callback finishes first; nextTick runs before the Promise reaction; then the loop reaches check and the immediate is typically observed before that new timer. Keep the claim scoped to the I/O callback—top-level timer/immediate order is not a stable assertion.',
    followUps: [
      ['Why does async/await not prevent blocking?', 'It yields only when execution reaches an await of pending work; CPU-bound synchronous code before that point still occupies the isolate.'],
      ['When should CPU work move to worker_threads?', 'When profiling identifies CPU-bound JavaScript that can be isolated and parallelized; account for serialization/message costs and bounded worker pools.'],
      ['How can process.nextTick cause an outage?', 'A recursively replenished nextTick queue can starve I/O and timers; use bounded work or yield with an appropriate scheduling mechanism.']
    ]
  },
  'node-advanced:streams': {
    mechanics: [
      'A stream moves chunks through a producer-consumer pipeline instead of requiring a whole payload in memory. Readable supplies chunks, Transform consumes and emits them, and Writable applies the final sink. A pipeline is only memory-bounded if each stage respects the pace of downstream stages.',
      'Writable.write(chunk) returning false means the internal buffer crossed its high-water mark; pause production until drain. Readable implementations can pause when downstream is slow. highWaterMark is a buffering threshold, not a hard cap on all process memory, so chunk size, object mode, concurrent pipelines, and each transform matter.',
      'Use stream.pipeline (or its Promise API) to connect stages, propagate errors, and destroy connected streams on failure. For uploads, also enforce size limits, abort on client disconnect, and clean up partial destinations.'
    ],
    comparison: [
      ['Buffer whole file', 'Simple for small bounded payloads; memory scales with file size and concurrent requests.'],
      ['Stream with backpressure', 'Memory is bounded by in-flight chunks and stage buffers, at the cost of more explicit cancellation/error handling.'],
      ['pipe()', 'Connects flow, but a multi-stage operation still needs coordinated error and cleanup handling.'],
      ['pipeline()', 'Coordinates errors and destruction across the complete chain.']
    ],
    walkthrough: 'For a CSV import, pipe a file Readable through a parser Transform and a bounded batch writer. If the database slows, stop reading when the writer signals backpressure instead of building an unbounded array. Test a slow sink, mid-stream disk/network failure, client abort, and an input larger than available memory.',
    followUps: [
      ['What does write() returning false mean?', 'Stop producing until drain; continuing to write can grow buffered memory.'],
      ['Why is pipeline safer than a chain of pipe() calls?', 'It centralizes completion/error propagation and tears down connected streams on failure.'],
      ['What else bounds memory under concurrency?', 'Limit concurrent pipelines, chunk/batch sizes, per-stage highWaterMarks, and maximum accepted input size.']
    ]
  }
}

const trackMechanics = {
  react: 'Trace a React update as state/props/context scheduling render work, reconciliation of element identity, and a commit of necessary host changes. Rendering should be pure because it may be repeated or abandoned; effects and event handlers own external synchronization and user-triggered work.',
  angular: 'Trace the value from its source (input, signal, observable, event, or service) to the notification that marks a view, then through the relevant change-detection boundary. Prefer explicit ownership, derived state, and teardown over hidden mutation or manual refresh loops.',
  aws: 'Trace a request end-to-end: caller identity and authorization, network route and boundary controls, service/resource policy, data path, and telemetry. A successful design names the principal, action, resource, failure boundary, and observable signal instead of relying on a service name alone.',
  'node-advanced': 'Trace work by execution context: synchronous JavaScript on the event-loop thread, asynchronous I/O/native work, callback scheduling, and resource cleanup. Bound CPU, buffers, concurrency, retries, and shutdown time; asynchronous syntax alone does not make work parallel or safe.',
  devops: 'Trace a change from source revision through repeatable build, artifact identity, verification gates, deployment strategy, runtime health, and rollback. Every stage should have an owner, a measurable signal, and a bounded failure response.'
}

export function getDeepStudy(track, topic) {
  const guide = guides[`${track}:${topic.id}`]
  const mechanics = guide?.mechanics.join('\n\n') || `${trackMechanics[track] || trackMechanics.devops}\n\nApply that trace to ${topic.title}: ${topic.summary} The important rule is ${topic.answer} Watch for this failure mode: ${topic.mistakes}`
  const comparison = guide?.comparison || [
    ['Recommended model', topic.answer],
    ['Common failure', topic.mistakes]
  ]
  const walkthrough = guide?.walkthrough || `Use this lab as a worked example for “${topic.practice}”. Trace its input, the state or resource boundary, the observable result, and what cleanup or failure behavior is required. Then change one assumption from the prompt and explain which line or invariant must change. Run the example with both the normal case and the trap described above, and state what evidence would prove the corrected behavior.`
  const followUps = guide?.followUps || [
    [topic.practice, `A complete answer should connect the prompt to this rule: ${topic.answer}`],
    [`What breaks if this trap appears: ${topic.mistakes}`, `Explain the failure mechanism, the impact, and the smallest correction that preserves the intended behavior.`],
    [`How would you verify ${topic.title} in production?`, 'Name a focused test, the runtime signal or metric you would inspect, and the rollback or recovery action if the check fails.']
  ]

  return { mechanics, comparison, walkthrough, followUps }
}
