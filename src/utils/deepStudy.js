const guides = {
  'react:memo': {
    mechanics: [
      'useMemo caches the return value of a pure calculation between renders while every dependency remains equal under Object.is. React calls the calculation during render on the first render and again when a dependency changes; it is not a background cache or an effect. Keep it free of side effects because rendering may be repeated, including extra development checks in Strict Mode.',
      'Its main uses are reducing a measured expensive calculation or preserving object/array identity when that identity is an input to a memoized child or another dependency-sensitive API. If products and query are unchanged, a filtered/sorted result can be reused. If either changes, the calculation runs again. Mutating products in place can leave dependencies looking unchanged and cause a stale cached result, so update state immutably.',
      'The dependency array is a correctness declaration, not a tuning knob. Include every reactive value read by the calculation; omitting one can return a result based on stale props/state. Adding useMemo around a trivial expression adds comparison and maintenance cost without useful savings. React may discard memoized values in some circumstances, so application correctness must not depend on the cache existing.',
      'React Compiler can automatically memoize values and components in supported project configurations. Check whether it is enabled before manually adding useMemo everywhere. The reliable workflow is to profile the interaction, identify expensive repeated work, memoize that boundary, and compare render/CPU measurements.'
    ],
    comparison: [
      ['useMemo', 'Caches a calculated value; the calculation runs during render when dependencies change.'],
      ['useCallback', 'Caches a function identity; conceptually similar to useMemo(() => fn, deps), with a clearer function-specific API.'],
      ['React.memo', 'Can skip a parent-driven child render when props compare equal; it does not cache a calculation inside the component.'],
      ['Derived value without memo', 'Simplest and often best for cheap calculations; recomputes on render without adding dependency complexity.']
    ],
    walkthrough: 'For a product table, profile first and confirm filtering/sorting is a meaningful part of render cost. Compute visibleProducts with useMemo from products and query; include both in the dependency list and update products immutably. If sorting is O(n log n), memoization avoids repeating that work when only unrelated state such as an open help tooltip changes. Verify query edits and product updates recompute, while unrelated state changes reuse the result. If the dataset is small, remove the memo if measurement shows no benefit.',
    followUps: [
      ['Can useMemo guarantee that a value persists forever?', 'No. It is a performance optimization whose cached value may be discarded; correctness must follow from the calculation and state, not cache retention.'],
      ['What is the risk of omitting a dependency?', 'The calculation can reuse a value derived from stale props or state. Include all reactive values and restructure code rather than suppressing dependency checks.'],
      ['When would you avoid useMemo?', 'For cheap calculations without a measured identity-sensitive consumer; the cache and dependency complexity may cost more than recomputing.']
    ]
  },
  'react:memo-component': {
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
  'angular:subject-types': {
    mechanics: [
      'Subject is both an Observer and an Observable: code can call next/error/complete, while multiple subscribers receive the same future notifications. It has no current value for a late subscriber. BehaviorSubject requires an initial value and synchronously emits its current value to each new subscriber before later notifications. ReplaySubject stores a configured number or time window of notifications and replays them to later subscribers; without a bound it can retain unbounded data.',
      'These are multicast coordination primitives, not automatically safe application stores. Keep a writable Subject private and expose asObservable() so consumers cannot inject values or terminate the stream. Model durable current state with a value that has a clear owner; use a Subject for events such as refreshRequested or toastDismissed, where replaying an old event to a new consumer would be incorrect.',
      'All Subject variants are terminal: error or complete ends the stream, and later next calls are ignored. BehaviorSubject can replay its last value to a late subscriber while active; after termination, terminal notification semantics apply. Unsubscribe consumers when their lifetime ends, and avoid using shareReplay or ReplaySubject without deciding who owns cache lifetime and reset behavior.',
      'A toast is an event: a subscriber should see only toasts emitted while it is subscribed, not a stale toast after navigating back. Authentication state is different: a new navigation guard needs the current signed-in state immediately, so a state stream with a well-defined initial/loading state is appropriate. Distinguish an initial “unknown/loading” state from “logged out” instead of using null ambiguously.'
    ],
    comparison: [
      ['Subject', 'Multicast future events only; late subscribers get no earlier values.'],
      ['BehaviorSubject', 'Requires an initial value and immediately emits the latest state to each new subscriber.'],
      ['ReplaySubject', 'Replays a configured history/window; useful only when late consumers need history and retention is bounded.'],
      ['Observable from a service', 'A read-only API can expose a Subject-backed stream without granting callers mutation or completion access.']
    ],
    walkthrough: 'Keep a private Subject<void> for refresh clicks and expose refresh$ asObservable(); subscribers need an event, not an initial “refresh happened” value. For session state, prefer a typed stream such as { kind: \"loading\" | \"signedIn\" | \"signedOut\" } so new consumers immediately receive the current state without conflating unknown and logged-out. Test late subscription, teardown, repeated emissions, and ensure feature code cannot call next or complete.',
    followUps: [
      ['Why is BehaviorSubject a poor default for a toast event?', 'A late subscriber receives the old current toast and may display an event that already happened; a Subject models future-only events.'],
      ['How can an unbounded ReplaySubject cause a leak?', 'It retains emitted values for future subscribers; use a finite buffer/window and define when the subject is released.'],
      ['Why expose asObservable()?', 'It narrows the public API so consumers can subscribe but cannot next, error, or complete the producer.']
    ]
  },
  'angular:cva': {
    mechanics: [
      'ControlValueAccessor is the bridge between Angular Forms and a custom UI control. The form model is the source of programmatic values and disabled state; the component reports user-originated value changes and touch interaction back through callbacks supplied by the forms API. The custom control should not create a second competing form model.',
      'writeValue(value) is called by the form to render a model-to-view update. It must update internal display state without calling the registered onChange callback, or a programmatic write echoes back as if the user changed the value. registerOnChange(fn) stores the callback for user edits; registerOnTouched(fn) stores the callback used when the control is blurred or otherwise considered touched. setDisabledState synchronizes disabled behavior and accessibility state.',
      'The control’s template must reflect value, disabled, focus, and validation state. Use NG_VALUE_ACCESSOR with forwardRef when providing the component as a multi provider. If the component is composite, decide which DOM interaction marks it touched and ensure keyboard controls work. Do not emit duplicate onChange calls for one user action.',
      'A rating control is a useful example: the form writes a numeric value into the component; clicking or keyboard-selecting a star invokes onChange once; blur invokes onTouched; disabling the parent form disables all star buttons. Required/min/max validation remains owned by the Angular FormControl unless the component deliberately implements a separate validator contract.'
    ],
    comparison: [
      ['writeValue', 'Model → view. Render the incoming value; do not call onChange.'],
      ['registered onChange', 'View → model. Invoke only after a genuine user value change.'],
      ['registered onTouched', 'Report interaction/blur so the form can update touched state; it is not a value callback.'],
      ['setDisabledState', 'Synchronize disabled state from the form and prevent user interaction.']
    ],
    walkthrough: 'For a rating control, initialize value to null and disabled to false. Store the callbacks supplied by registerOnChange and registerOnTouched. writeValue updates the selected stars only. A pointer or keyboard selection updates the view and calls onChange(value) once; blur calls onTouched(); setDisabledState disables every button and exposes aria-disabled. Verify a form.reset() updates the display without emitting a new user value, and that disabled controls cannot be changed by mouse or keyboard.',
    followUps: [
      ['Why must writeValue not invoke onChange?', 'It is a model-to-view write. Echoing it back reports a programmatic form update as a user edit and can create loops or incorrect dirty state.'],
      ['When should a CVA invoke onTouched?', 'When the user has interacted and the control loses focus or reaches the component’s defined touched boundary, not on every value write.'],
      ['What is the difference between CVA and Validator?', 'CVA synchronizes value/touched/disabled state; Validator contributes validity errors. A custom component may implement both, but they are separate contracts.']
    ]
  },
  'react:hydration': {
    mechanics: [
      'Server rendering sends HTML produced from the server’s React tree. Hydration attaches client event handling and reconciles that existing markup rather than treating it as an empty mount. The server output and the client’s first render must describe compatible trees: element structure, text, attributes, and generated IDs must agree where React expects to hydrate.',
      'Mismatches commonly come from values that differ by environment or time: Date.now(), random IDs, locale/time-zone formatting, browser-only storage, window size, or data fetched differently on server and client. Do not read browser-only state during the first client render if the server could not read the same value. Render a deterministic initial state, then update after hydration in an effect, or pass the same serialized data to both renders.',
      'useId provides IDs that remain consistent across server and client when the component tree is consistent; it is not a list key and multiple independent roots need coordinated identifier prefixes. For external stores, use the framework-supported server snapshot so the initial client snapshot matches the HTML. Suppressing a hydration warning hides evidence and does not repair different application state.',
      'Streaming and selective hydration can make different parts of a page interactive at different times. Keep boundaries and server/client data contracts explicit, avoid event-time assumptions before a boundary hydrates, and test the production server-rendered output—not only client-side development rendering.'
    ],
    comparison: [
      ['Hydration', 'Attaches behavior to server-produced markup; requires a compatible initial client tree.'],
      ['Client-only mount', 'Builds the DOM on the client from scratch; avoids server/client markup matching but delays content and may hurt first paint/SEO.'],
      ['Deterministic initial value + effect update', 'Keeps server and first client output aligned, then introduces browser-only state after hydration.'],
      ['Suppressing a warning', 'Changes diagnostics, not the underlying mismatch or potentially incorrect DOM/state.']
    ],
    walkthrough: 'A server-rendered clock should not call new Date() independently during server render and first client render; those timestamps can differ. Pass a server-generated initial timestamp as data, render that exact value during hydration, then update the live clock in an effect. For IDs, use useId rather than Math.random(). Test server output against the first client render in the target locale/time zone and ensure no browser globals are accessed during module evaluation or render.',
    followUps: [
      ['Why does moving a window read into useEffect fix some mismatches?', 'The initial server/client tree stays deterministic; the browser-specific value is applied only after hydration.'],
      ['Is useId a replacement for list keys?', 'No. useId creates stable accessibility/relationship IDs; list keys must identify item identity among siblings.'],
      ['Why not suppressHydrationWarning globally?', 'It masks a mismatch that can leave the DOM inconsistent with React state and make debugging harder; fix the differing initial data/tree.']
    ]
  },
  'aws:xray': {
    mechanics: [
      'Distributed tracing follows one logical request across services using a trace identifier and parent-child segments. A service creates a segment for its work and subsegments for downstream calls; parent relationships and timestamps let the trace view attribute latency and errors to a hop. Trace context must be propagated across HTTP, messaging, and asynchronous boundaries, otherwise the service map shows disconnected traces.',
      'Instrumentation is only useful when it measures the intended boundary. Record downstream calls, relevant fault/error state, and bounded annotations that support filtering. Do not put credentials, tokens, full request bodies, or unbounded user identifiers into annotations or metadata. Logs should include a correlation identifier so an operator can jump from a trace to sanitized service logs.',
      'Sampling controls cost and volume. Head-based sampling decides early and may miss rare failures; choose rules that retain enough representative traffic and ensure error/slow traces can be investigated with metrics and logs even when no trace was sampled. Traces complement, rather than replace, service-level metrics and structured logs.',
      'For API → service → RDS/S3, instrument the inbound request and outbound calls, preserve trace context through the SDK/framework, and compare segment durations. A long database subsegment with a short application segment points toward query/pool/DB latency; a gap between services may indicate queue wait, missing instrumentation, or context propagation failure.'
    ],
    comparison: [
      ['Trace', 'One request’s causal path across service boundaries; useful for locating latency and error contribution.'],
      ['Metric', 'Aggregated numeric signal across many requests; supports alerting and trend detection.'],
      ['Structured log', 'Detailed event context for a service decision or failure; correlate with trace/request IDs.'],
      ['Sampling', 'Controls which traces are retained; it is not a guarantee that every failure has a trace.']
    ],
    walkthrough: 'Instrument an API handler, its database query, and an S3 call. Confirm the incoming trace context is accepted, child spans are attached to the same trace, errors and latency are recorded, and a request ID appears in sanitized logs. Inject a slow DB response and verify the DB span accounts for the delay. Then remove propagation at a test boundary and confirm the resulting disconnected trace is visible as an instrumentation defect.',
    followUps: [
      ['Why are metrics still needed if traces exist?', 'Sampling may omit requests, and traces are request-level detail; metrics provide complete aggregated signals for alerting and capacity trends.'],
      ['What should not be attached to a trace?', 'Secrets, access tokens, sensitive personal data, and high-cardinality or unbounded identifiers that create privacy and cost risks.'],
      ['What does a missing downstream span indicate?', 'The call may be uninstrumented, context may not be propagated, or sampling/async boundaries may break correlation; check each boundary.']
    ]
  },
  'devops:canary': {
    mechanics: [
      'A canary release sends a small, controlled share of production traffic to a new artifact while the stable version continues serving the rest. The cohort can be selected by percentage, tenant, region, or other routing key. The key safety property is that the rollout has explicit observation windows and stop/advance criteria—not merely that traffic was shifted gradually.',
      'Choose a few guardrail signals tied to user impact and known failure modes: error rate, p95/p99 latency, saturation, and a critical business outcome. Compare canary and control cohorts over enough requests and time to avoid reacting to noise; low-volume services may need a longer window or synthetic checks. Set an automatic abort threshold and define who can override it.',
      'A canary only isolates risk if versions can coexist. APIs, database schemas, queue messages, caches, and session formats must remain backward/forward compatible during the rollout. Use expand-migrate-contract schema changes and versioned event contracts; otherwise the old version can fail on data written by the canary, or vice versa.',
      'On regression, stop traffic increase, route new requests back to stable, drain canary work safely, and verify recovery from metrics. Rollback may not undo data already written, so define a repair or roll-forward plan. Keep artifact identity immutable and record exactly which revision received each cohort.'
    ],
    comparison: [
      ['Canary', 'Small cohort exposed first; supports direct control comparison and gradual abort, but needs reliable routing and enough sample volume.'],
      ['Blue-green', 'Switches traffic between complete environments; fast cutover/rollback, but duplicate capacity and data compatibility are required.'],
      ['Rolling deployment', 'Replaces instances progressively; simple infrastructure pattern, but old/new versions coexist and cohort comparison may be less direct.']
    ],
    walkthrough: 'Deploy one immutable artifact to a 5% cohort and keep 95% on stable. Compare canary and control 5xx rate and p95 latency over a defined minimum request count/window; also run a checkout synthetic and observe DB saturation. Advance to 25% only if both service and business guardrails pass. If errors exceed the abort threshold, freeze promotion, route traffic back to stable, verify recovery, and inspect whether canary-written data remains compatible before declaring rollback complete.',
    followUps: [
      ['Why can a 5% canary be inconclusive?', 'It may see too few requests or miss a region/tenant-specific defect; define minimum sample size and representative cohort coverage.'],
      ['What makes database changes canary-safe?', 'Use backward-compatible expand-migrate-contract steps so old and new application versions can operate during overlap and rollback.'],
      ['What should trigger an automatic abort?', 'Predefined statistically meaningful regressions in user-impact guardrails such as errors, latency, or critical business success—not arbitrary host-level noise alone.']
    ]
  },
  'node-advanced:socketio-scale': {
    mechanics: [
      'A Socket.IO connection is owned by one Node process. In a multi-process deployment, a Redis adapter (or another compatible adapter) distributes room broadcasts and socket events between processes; it does not make the application’s business state durable, nor does it by itself move a live socket between nodes.',
      'If HTTP long-polling is enabled, one logical Socket.IO session can issue multiple HTTP requests, so a load balancer generally needs sticky routing to keep them on the process that owns the session. WebSocket-only transport avoids the repeated polling-request affinity requirement after upgrade, but changes compatibility and fallback behavior; it is not a substitute for shared event fan-out between nodes.',
      'Reconnection creates a new network session and may land on a different process. Treat rooms as ephemeral routing membership: authenticate the reconnect, authorize room membership again, rebuild it from durable application state, and let clients recover missed business events using a cursor/version or snapshot. Connection-state recovery can reduce gaps for supported configurations, but it has bounded retention and adapter/version limitations; do not treat it as durable replay.',
      'At scale, bound connections and outbound queues, apply backpressure or drop/coalesce replaceable updates, rate-limit client events, and monitor connection count, reconnect rate, fan-out latency, adapter health, and event-loop lag. Pub/sub fan-out to every node can become expensive for large broadcasts, so partition rooms or use a broker/topology suited to measured audience patterns.'
    ],
    comparison: [
      ['Sticky sessions', 'Keep polling requests for one session on its owning process; do not share room broadcasts or durable state.'],
      ['Redis adapter', 'Cross-process room/event fan-out; not a durable event log and not a replacement for reconstructing application state.'],
      ['WebSocket-only', 'Removes repeated polling affinity after upgrade but sacrifices polling fallback and still needs cross-node broadcast.'],
      ['Durable event log / cursor replay', 'Allows a reconnecting client to catch up from a persisted position; adds retention, authorization, and replay design.']
    ],
    walkthrough: 'Run two Socket.IO nodes behind a load balancer with the Redis adapter. Join a user to a room only after authentication and authorization; publish from node A and verify a client connected to node B receives the room event. Disconnect the client, publish a durable business update, then reconnect and fetch changes after its last acknowledged sequence before restoring room membership. Test node loss, Redis outage, duplicate reconnects, and a slow consumer without assuming the adapter retains every missed message.',
    followUps: [
      ['Do sticky sessions solve cross-node room broadcasts?', 'No. They keep polling requests on the owning node; a shared adapter or equivalent is needed for events published by other nodes.'],
      ['Does the Redis adapter guarantee delivery after a client disconnects?', 'No. Pub/sub fan-out is not a durable replay log; persist important events or provide snapshot/cursor catch-up.'],
      ['What must reconnect do besides reopening a socket?', 'Reauthenticate, reauthorize subscriptions, restore room membership, and reconcile missed state using a version or event cursor.']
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
  const walkthrough = guide?.walkthrough || `Worked scenario: ${topic.practice}\n\nStart with the normal path for “${topic.title}”: ${topic.summary} Then add the reported trap, “${topic.mistakes}”, and trace exactly where state, ownership, or time changes. The answer for the scenario should be: ${topic.answer}\n\nVerify the result with one happy-path test, one boundary/failure test, and one observable such as latency, error rate, trace propagation, state ownership, or resource cleanup. State explicitly what evidence would disprove the explanation.`
  const followUps = guide?.followUps || [
    [topic.practice, `A complete answer should connect the prompt to this rule: ${topic.answer}`],
    [`What breaks if this trap appears: ${topic.mistakes}`, `Explain the failure mechanism, the impact, and the smallest correction that preserves the intended behavior.`],
    [`How would you verify ${topic.title} in production?`, 'Name a focused test, the runtime signal or metric you would inspect, and the rollback or recovery action if the check fails.']
  ]

  return { mechanics, comparison, walkthrough, followUps }
}
