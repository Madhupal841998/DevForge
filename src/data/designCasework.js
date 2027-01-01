const casework = [
  {
    id: 'notification-service',
    type: 'hld',
    title: 'Notification service at 10 million/day',
    requirements: 'Fan out email, SMS, and push events; accept bursts; support user preferences, retries, deduplication, and delivery status.',
    capacity: '10M notifications/day / 86,400 ~= 116/s average. Budget 10x peak = 1,160/s ingress. At 2 KB/event, raw payload volume is ~20 GB/day or ~600 GB/30 days before replication and indexes. Partition queues by channel; keep payloads compact and store large attachments in object storage.',
    api: 'POST /notifications -> 202 {notificationId}; GET /notifications/{id}; internal event envelope includes tenant, recipient, template, channel, idempotencyKey.',
    model: 'Notification(id, recipientId, templateId, status, idempotencyKey); DeliveryAttempt(notificationId, channel, providerId, attempt, nextAttemptAt).',
    diagram: 'Client/API -> Outbox -> Event bus -> Preference/template resolver -> per-channel queues -> rate-limited workers -> providers\n                                            <- status events / DLQ <- retries',
    flow: 'Producer -> durable event bus -> preference/template resolver -> channel queues -> workers -> providers -> status events',
    tradeoffs: 'Partition queues by channel and tenant; isolate provider rate limits; at-least-once delivery with idempotent consumers. Do not promise exactly-once delivery from external providers.',
    failure: 'Provider throttling uses bounded exponential backoff and DLQ. Invalid addresses stop retrying. Queue age and delivery success are primary alarms.',
    code: 'async function deliver(message) {\n  const claim = await db.deliveryClaims.beginWithLease(message.idempotencyKey)\n  if (claim.state === \"sent\") return { status: \"duplicate\" }\n  if (claim.state === \"busy\") return { status: \"already-in-flight\" }\n\n  try {\n    const result = await provider.send(message.payload, {\n      idempotencyKey: message.idempotencyKey,\n      timeoutMs: 2500,\n    })\n    await db.deliveryClaims.markSent(claim.id, result.providerId)\n    return { status: \"sent\" }\n  } catch (error) {\n    await db.deliveryClaims.releaseForRetry(claim.id)\n    await db.deliveryAttempts.scheduleRetry(message.id, nextBackoff(message.attempt), error)\n    throw error\n  }\n}',
    tests: 'Duplicate event, provider timeout after provider accepted, tenant rate cap, invalid address, retry exhaustion, and delayed queue processing.',
    deepDive: {
      walkthrough: 'Start by writing the notification intent and idempotency key to an outbox in the same transaction as the business change. A relay publishes the outbox event; channel workers resolve preferences and templates, acquire a delivery lease, call the provider with a bounded timeout, then persist the provider receipt. If the process crashes after the provider accepts but before local success is stored, retry with the same provider idempotency key when supported and reconcile ambiguous outcomes instead of assuming exactly-once delivery.',
      comparisons: [
        ['Direct provider call in API request', 'Lower initial component count, but couples user latency and availability to provider latency and makes durable retry difficult.'],
        ['Outbox plus channel queues', 'Adds eventual consistency and operations, while preserving the intent and isolating provider rate limits and failures.']
      ],
      followUps: [
        ['How do you prevent losing an event between database commit and publish?', 'Commit the outbox row with the business transaction; publish asynchronously and mark it delivered only after broker acknowledgement.'],
        ['What is the effect of at-least-once delivery?', 'Consumers must be idempotent and duplicate attempts visible; do not claim exactly-once effects from an external provider.'],
        ['Which signal detects a stuck pipeline?', 'Queue age and oldest-message age, delivery success by channel/provider, retry rate, and DLQ growth.']
      ]
    },
  },
  {
    id: 'url-shortener',
    type: 'hld',
    title: 'URL shortener with analytics',
    requirements: 'Create short links, redirect with low latency, support expiry and abuse controls, and collect click analytics without slowing redirects.',
    capacity: 'Assume 100M new links/year: ~3.2 writes/s average. At 100 redirects per link, ~320 reads/s average; provision 10× peak and measure hot-link skew separately. A 1 KB record is ~100 GB/year before indexes and replicas. Cache hit ratio, not raw average, determines origin capacity.',
    api: 'POST /links {url, expiresAt?} -> 201 {code,url}; GET /{code} -> 302; GET /links/{code}/stats.',
    model: 'Link(code PK, destination, ownerId, createdAt, expiresAt, status); ClickEvent(code, timeBucket, region, referrerHash).',
    diagram: 'Create: API -> URL validation/abuse checks -> unique code -> SQL\nRedirect: edge/cache -> link store on miss -> 302; async click event -> stream -> analytics store',
    flow: 'Create -> validate/allowlist -> unique code -> database; redirect -> cache -> database fallback -> 302; analytics -> async event queue.',
    tradeoffs: 'Random base62 IDs simplify generation but need collision handling; cache hot links with bounded TTL; analytics can be eventually consistent.',
    failure: 'Protect against open-redirect abuse, code enumeration, cache stampedes, database outage, and expired-link races.',
    code: 'async function redirect(code) {\n  let link = await cache.get(`link:${code}`)\n  if (!link) {\n    link = await db.links.findActive(code)\n    if (!link || link.expiresAt <= new Date()) return notFound()\n    await cache.set(`link:${code}`, link, { ttlSeconds: 120 })\n  }\n  clickEvents.tryPublish({ code, at: Date.now() })\n  return { status: 302, location: link.destination }\n}\n\n// Validate allowed URL schemes when creating the link; never accept javascript: URLs.',
    tests: 'Code collision, expired link, blocked scheme, cache miss, analytics outage, and high-volume hot-link redirect.',
    deepDive: {
      walkthrough: 'Treat link creation and redirect as different workloads. On creation, normalize and validate the destination, apply abuse controls, generate a collision-resistant code, and persist it under a uniqueness constraint; retry only a bounded number of collisions. On redirect, check a cache entry whose TTL cannot outlive the link expiry, fall back to the authoritative store, and emit the click asynchronously so analytics backpressure cannot delay the 302.',
      comparisons: [
        ['Synchronous click write', 'Simplifies immediate counts but adds latency and makes analytics storage a redirect dependency.'],
        ['Asynchronous click event', 'Keeps redirect fast and tolerates eventual analytics, but needs durable buffering, deduplication policy, and lag monitoring.'],
        ['Sequential IDs', 'Compact and easy to allocate but enumerable; random codes reduce predictability while requiring collision handling.']
      ],
      followUps: [
        ['How do you avoid returning an expired cached link?', 'Bound cache TTL by remaining link lifetime and validate expiry on cache hits where correctness requires it.'],
        ['What protects the redirect endpoint from abuse?', 'Destination validation at create time, rate limits, reputation checks, enumeration controls, and a fast deny/disable path.'],
        ['Can click analytics be exact?', 'Define whether at-least-once events and approximate aggregation are acceptable; deduplicate by a chosen event identity if required.']
      ]
    },
  },
  {
    id: 'booking-system',
    type: 'hld',
    title: 'Seat and appointment booking',
    requirements: 'Search availability, hold a resource briefly, confirm payment safely, prevent double booking, and expire abandoned holds.',
    capacity: 'For a 20k-seat event with 100k users arriving in 60 seconds, average arrival is ~1,667 requests/s; bursts may be much higher. Search can be cached, but the hold path must serialize contention per seat. Cap per-user active holds and queue or shed excess traffic.',
    api: 'GET /slots?date=...; POST /holds {slotId, idempotencyKey}; POST /bookings/{id}/confirm.',
    model: 'Slot(id, resourceId, startAt, capacity); Hold(id, slotId, userId, expiresAt, status); Booking(id, slotId, userId, paymentRef).',
    diagram: 'Search (cache/read replica) -> hold command -> conditional DB transaction -> payment authorization -> confirm/outbox\n                                                              -> expiry worker releases abandoned hold',
    flow: 'Search availability -> conditional hold transaction -> payment authorization -> idempotent booking confirmation -> outbox event.',
    tradeoffs: 'Strong consistency for inventory reservation; cached search may be stale but final hold is authoritative. Avoid a distributed transaction across payment and database.',
    failure: 'Use unique constraints or atomic conditional writes, idempotent payment keys, hold expiry worker, and reconciliation for ambiguous provider timeouts.',
    code: `BEGIN;
UPDATE slots SET remaining = remaining - 1
WHERE id = :slot_id AND remaining > 0;
-- Abort unless exactly one row changed.
INSERT INTO holds(id, slot_id, user_id, expires_at, state, idempotency_key)
VALUES (:hold_id, :slot_id, :user_id, NOW() + INTERVAL 5 MINUTE, 'HELD', :key);
INSERT INTO outbox(event_type, aggregate_id, payload)
VALUES ('HoldCreated', :hold_id, :payload);
COMMIT;
-- Confirm uses a conditional HELD -> CONFIRMED transition and is idempotent.`,
    tests: 'Two users racing for the last seat, duplicate confirmation, payment timeout, expired hold, and worker crash between payment and booking.',
    deepDive: {
      walkthrough: 'Availability reads are advisory; the hold transaction is the linearization point. Use a conditional decrement or row lock and insert the hold atomically, then commit before contacting the payment provider. Confirm and expire must be competing conditional state transitions so only one wins. If payment authorization succeeds but the caller times out, retry with the same idempotency key and reconcile provider state before creating a second charge or releasing a paid reservation.',
      comparisons: [
        ['Cached availability', 'Scales search and can be briefly stale; never use it as the final authorization to sell a seat.'],
        ['Atomic database hold', 'Serializes only the contested inventory update and provides an authoritative success/failure result.'],
        ['Distributed lock around checkout', 'Adds lease expiry and lock-service failure modes; often unnecessary when a conditional database write can enforce the invariant.']
      ],
      followUps: [
        ['Two buyers request the last seat at once. What invariant must hold?', 'Remaining capacity cannot fall below zero and at most one active hold can own the final unit.'],
        ['Payment succeeds but confirmation response is lost. What happens on retry?', 'Use a stable payment idempotency key and make the HELD-to-CONFIRMED transition idempotent; reconcile ambiguous provider outcomes.'],
        ['How do abandoned holds release inventory?', 'An expiry worker performs a conditional HELD-to-EXPIRED transition and releases stock exactly once, with metrics for delayed expiry.']
      ]
    },
  },
  {
    id: 'parking-lot-advanced',
    type: 'lld',
    title: 'Parking lot with pricing and concurrency',
    requirements: 'Support vehicle fit, multiple floors, entry/exit gates, tickets, pricing policies, and simultaneous allocation.',
    capacity: 'For 1,000 spots and 4 gates, allocation is a small write workload but a correctness-critical contention point. Keep a unique active assignment per spot; index free spots by floor and vehicle class. Sweep expired claims in batches instead of scanning all spots.',
    api: 'ParkingLot.park(vehicle, gateId); Ticket.close(exitGateId); PricingPolicy.quote(ticket, exitTime).',
    model: 'ParkingLot -> Floors -> Spots; Vehicle; Ticket; Gate; PricingPolicy; Payment; SpotAssignment.',
    schema: `CREATE TABLE spots (
  id BIGINT PRIMARY KEY,
  floor_id BIGINT NOT NULL,
  spot_class VARCHAR(24) NOT NULL,
  state VARCHAR(16) NOT NULL,
  version BIGINT NOT NULL DEFAULT 0,
  INDEX free_spots (state, spot_class, floor_id, id)
);
CREATE TABLE tickets (
  id BIGINT PRIMARY KEY,
  spot_id BIGINT NOT NULL,
  vehicle_id BIGINT NOT NULL,
  state VARCHAR(16) NOT NULL,
  entry_at DATETIME(6) NOT NULL,
  exit_at DATETIME(6) NULL,
  pricing_version VARCHAR(40) NOT NULL,
  idempotency_key VARCHAR(100) NOT NULL UNIQUE,
  active_spot_id BIGINT GENERATED ALWAYS AS (
    CASE WHEN state = 'OPEN' THEN spot_id ELSE NULL END
  ) STORED,
  UNIQUE KEY one_open_ticket_per_spot (active_spot_id),
  FOREIGN KEY (spot_id) REFERENCES spots(id),
  INDEX open_tickets (state, entry_at)
);
CREATE TABLE payments (
  id BIGINT PRIMARY KEY,
  ticket_id BIGINT NOT NULL,
  idempotency_key VARCHAR(100) NOT NULL UNIQUE,
  amount DECIMAL(10,2) NOT NULL,
  state VARCHAR(16) NOT NULL,
  provider_reference VARCHAR(120) NULL,
  FOREIGN KEY (ticket_id) REFERENCES tickets(id)
);`,
    diagram: 'Entry gate -> allocator -> atomic spot claim -> ticket\nExit gate -> ticket/pricing strategy -> payment -> idempotent close -> release spot',
    flow: 'Gate requests compatible free spot -> allocation service atomically claims spot -> ticket issued -> exit computes quote -> payment -> release spot.',
    tradeoffs: 'Strategy pattern for pricing and spot selection; repository boundary for persistence. Database uniqueness/locking protects multiple gate processes.',
    failure: 'Payment failure keeps ticket open; duplicate exit is idempotent; abandoned claims expire; do not mark a spot free before payment/exit policy succeeds.',
    code: `type SpotClass = \"compact\" | \"standard\" | \"accessible\"
interface PricingPolicy { quote(ticket: Ticket, exitAt: Date): Money }

async function park(tx, vehicle, requestKey) {
  return tx.transaction(async (db) => {
    const prior = await db.tickets.findByIdempotencyKey(requestKey)
    if (prior) return prior

    const spot = await db.spots.findCompatibleFreeForUpdate(
      vehicle.requiredClass,
      { skipLocked: true },
    )
    if (!spot) throw new LotFullError()

    const claimed = await db.spots.claimIfFree(spot.id, spot.version)
    if (!claimed) throw new SpotClaimConflict()
    return db.tickets.create({
      spotId: spot.id,
      vehicleId: vehicle.id,
      state: \"OPEN\",
      pricingVersion: currentPricing.version,
      idempotencyKey: requestKey,
    })
  })
}

async function beginExit(ticketId, exitKey, exitAt) {
  const ticket = await repository.tickets.getOpen(ticketId)
  const quote = pricing.forVersion(ticket.pricingVersion).quote(ticket, exitAt)
  // Provider call is outside the DB transaction; reuse the same idempotency key.
  const payment = await provider.charge(quote, { idempotencyKey: exitKey })
  return repository.transaction(async (tx) => {
    await tx.payments.recordOnce(ticketId, exitKey, quote, payment.reference)
    await tx.tickets.closeIfOpen(ticketId, exitAt)
    await tx.spots.releaseForClosedTicket(ticket.spotId, ticketId)
  })
}`,
    tests: 'Parallel entry for one spot, incompatible vehicle, lost ticket, duplicate exit, failed payment, and pricing boundary at midnight.',
    deepDive: {
      walkthrough: 'The allocator must claim a compatible spot and create its ticket in one transaction. A candidate free spot can become occupied between selection and update, so use row locking or a conditional status update and retry another candidate on conflict. On exit, calculate a quote from the stored entry time and pricing-policy version. Call the payment provider outside the DB transaction with a stable idempotency key, then conditionally close the ticket and release the spot in a transaction. If the provider response is ambiguous, reconcile by idempotency key before retrying; never free the spot while payment/ticket state is unresolved.',
      comparisons: [
        ['In-memory allocator lock', 'Fast in one process but does not protect multiple gates, replicas, restarts, or failover.'],
        ['Database conditional claim', 'Coordinates all gate processes and lets a uniqueness/transaction invariant prevent double assignment.'],
        ['Strategy for pricing', 'Makes policy replaceable and testable without mixing fee rules into ticket lifecycle or gate orchestration.']
      ],
      followUps: [
        ['How do you stop two gates assigning the same spot?', 'Lock or conditionally update the spot in persistent storage and enforce one active assignment with a uniqueness constraint.'],
        ['What if payment succeeds but the exit service crashes?', 'Persist an idempotency key and payment reference, then resume or reconcile the close operation without charging again.'],
        ['How should pricing policy changes affect an open ticket?', 'Store the policy/version or quote inputs applied at entry and define explicitly whether a later policy change is grandfathered.']
      ]
    },
  },
  {
    id: 'elevator-control',
    type: 'lld',
    title: 'Elevator control system',
    requirements: 'Serve hall and cabin requests across elevators while balancing wait time, direction, capacity, and maintenance state.',
    capacity: 'A 20-floor building with 4 cars has at most 80 floor/cabin buttons, but the cost is scheduling under bursty arrivals. Keep pending requests bounded and deduplicated by floor/direction; dispatch should be O(number of cars) per new hall request.',
    api: 'ElevatorController.requestHall(floor, direction); Elevator.requestFloor(floor); Elevator.setOutOfService().',
    model: 'ElevatorSystem, Elevator, Door, Request, Scheduler, MotionPolicy, State (Idle/Moving/DoorOpen/OutOfService).',
    diagram: 'Hall/cabin request -> scheduler scores eligible cars -> command queue -> car state machine -> sensor events\n                                              <- completion/capacity/fault events <-',
    flow: 'Request -> scheduler selects feasible elevator -> state machine moves -> stop and open -> clear request -> schedule next stop.',
    tradeoffs: 'Scheduler policy is replaceable; state machine rejects illegal transitions. Keep scheduling separate from physical elevator state.',
    failure: 'Door obstruction prevents movement; emergency stop overrides scheduling; failed elevator redistributes pending requests.',
    code: 'type Direction = \"up\" | \"down\" | \"idle\"\ntype State = \"idle\" | \"moving\" | \"door-open\" | \"out-of-service\"\n\nfunction score(car: Elevator, request: HallRequest): number {\n  if (car.state === \"out-of-service\" || car.load >= car.capacity) return Infinity\n  const reversalCost = car.direction !== \"idle\" && car.direction !== request.direction ? 100 : 0\n  return Math.abs(car.floor - request.floor) + reversalCost + car.load * 2\n}\n\nfunction assign(request: HallRequest, fleet: Elevator[]) {\n  return fleet.toSorted((a, b) => score(a, request) - score(b, request))[0] ?? null\n}',
    tests: 'Opposite-direction requests, capacity reached, door obstruction, elevator failure with queued stops, and duplicate button press.',
    deepDive: {
      walkthrough: 'Treat each elevator as a state machine driven by sensor events and commands, not as a scheduler-owned position variable. A hall request enters a bounded pending set; the scheduler filters out-of-service/full cars, scores eligible cars using direction and distance, and assigns the request. The controller issues movement commands, but only confirmed floor/door sensor events advance state and clear stops. A fault moves the car to an unavailable state and returns its unserved requests to scheduling.',
      comparisons: [
        ['Nearest-car dispatch', 'Easy to explain and often reasonable at low load, but can send cars away from their current sweep and increase total stops.'],
        ['Direction-aware sweep', 'Keeps cars serving requests along their current direction; can improve throughput but may delay opposite-direction riders.'],
        ['Central scheduler', 'Sees fleet-wide state, but must tolerate stale telemetry and isolate hardware control from dispatch policy.']
      ],
      followUps: [
        ['How do you prevent repeated presses from creating duplicate work?', 'Deduplicate pending requests by floor/direction and make assignment updates idempotent.'],
        ['What happens when a car fails while carrying queued stops?', 'Mark it unavailable, retain safety state, requeue unserved requests, and notify affected passengers/operators.'],
        ['How would you measure scheduler quality?', 'Track wait and ride time percentiles, missed/expired requests, reversal count, utilization, and fairness across floors.']
      ]
    },
  },
  {
    id: 'inventory-reservation',
    type: 'lld',
    title: 'Inventory reservation and order state',
    requirements: 'Reserve item quantities during checkout, expire holds, commit on payment success, and return stock on cancellation.',
    capacity: 'If 5,000 units receive 20,000 simultaneous checkout attempts, correctness depends on atomic conditional decrement, not a prior availability read. Partition writes by SKU only when hot-SKU contention requires it; keep reservations indexed by expiry for bounded cleanup.',
    api: 'Inventory.reserve(sku, quantity, orderId, ttl); Reservation.commit(); Reservation.release(reason).',
    model: 'InventoryItem(sku, available); Reservation(id, sku, quantity, orderId, expiresAt, state); Order(state).',
    diagram: 'Order -> reserve transaction (stock decrement + reservation + outbox) -> payment\n                                  <- payment event -> conditional commit/release -> inventory event',
    flow: 'Order created -> atomic reserve -> payment pending -> commit or release -> outbox publishes state change.',
    tradeoffs: 'Repository transaction owns stock decrement and reservation insert. State transitions are explicit and idempotent.',
    failure: 'Payment webhook duplication, expiration racing with payment success, and worker retries require conditional state transitions.',
    code: 'UPDATE inventory SET available = available - :qty\nWHERE sku = :sku AND available >= :qty;\n-- insert reservation in the same transaction',
    tests: 'Two concurrent reservations for final units, duplicate commit, expiry/payment race, cancellation after commit, and unknown SKU.',
    deepDive: {
      walkthrough: 'The stock check and decrement must be one atomic operation; a prior SELECT followed by an unconditional UPDATE is a race. Insert the reservation and outbox event in the same transaction as the decrement. Payment callbacks and expiry workers compete through a conditional state transition, so exactly one may move HELD to COMMITTED or RELEASED. A retry should return the existing reservation for the same order/idempotency key rather than decrement again.',
      comparisons: [
        ['Read availability then decrement', 'Looks correct in a single request but concurrent readers can both observe the last unit and oversell.'],
        ['Conditional decrement plus reservation row', 'The database serializes the invariant and records why stock is unavailable.'],
        ['Saga across inventory and payment', 'Avoids a distributed transaction; requires idempotent steps, compensation, and reconciliation for ambiguous outcomes.']
      ],
      followUps: [
        ['How do you ensure two orders cannot reserve the final unit?', 'Use an atomic condition such as available >= quantity and require exactly one affected row in the same transaction as the reservation.'],
        ['Expiry fires at the same time as payment success. Who wins?', 'A conditional transition from HELD chooses one winner; the loser reads final state and performs no duplicate side effect.'],
        ['What changes for a very hot SKU?', 'Measure lock contention first; then consider queueing per SKU, partitioning, or preallocation while preserving a single authoritative inventory invariant.']
      ]
    },
  },
  {
    id: 'file-upload-workflow',
    type: 'lld',
    title: 'File upload processing workflow',
    requirements: 'Issue a private upload URL, validate file metadata, scan/process asynchronously, and expose readiness to clients.',
    capacity: 'For 50,000 uploads/day at 20 MB average, ingest is ~1 TB/day. Keep bytes in object storage, not app/database; queue metadata only. Limit concurrent scanners by CPU and quarantine storage, and expire incomplete multipart uploads.',
    api: 'UploadService.createIntent(metadata); UploadService.complete(id); GET /files/{id} returns status.',
    model: 'UploadIntent, StoredObject, ProcessingJob, ScanResult; status state machine Pending -> Uploaded -> Scanning -> Ready/Rejected.',
    diagram: 'Client -> authenticated API -> short-lived signed URL -> private object bucket -> event/queue\n                                                           -> scanner/transformer -> status DB -> authorized download',
    flow: 'API authorizes -> presigned upload -> object event -> queue -> scanner/transformer -> status update -> download grant.',
    tradeoffs: 'Object storage keeps binary data out of app servers; queue separates slow work. Store checksums and immutable object versions.',
    failure: 'Reject MIME/size mismatch, duplicate object events, malware, orphaned uploads, and processing timeout; grant downloads only when Ready.',
    code: 'if (file.status !== \"Uploaded\") throw new ConflictError()\nawait scanner.scan(file.objectKey)\nawait repository.transition(file.id, \"Scanning\", \"Ready\")',
    tests: 'Spoofed content type, duplicate event, scanner failure, expired upload intent, cross-tenant access, and partial multipart upload.',
    deepDive: {
      walkthrough: 'The API authorizes the tenant and creates a short-lived upload intent with expected size, checksum, and object key. The client uploads directly to a private bucket using a narrowly scoped signed request. Treat the object-created event as at-least-once: claim a processing job idempotently, verify the actual object metadata and checksum, scan and transform in quarantine, and transition to Ready only after successful validation. Downloads are authorized only for Ready objects.',
      comparisons: [
        ['Proxy bytes through application servers', 'Centralizes validation but consumes application bandwidth, memory, and connection capacity for large uploads.'],
        ['Direct signed object upload', 'Scales byte transfer independently; the API must scope credentials, validate completion, and prevent access before scanning.'],
        ['Inline scanning', 'Simple readiness semantics but ties upload latency to scanner availability and duration.'],
        ['Queued scanning', 'Improves ingestion resilience while requiring explicit Pending/Scanning/Rejected states and status polling or notifications.']
      ],
      followUps: [
        ['Why is the client-provided MIME type insufficient?', 'It is untrusted metadata; inspect file signatures/content and enforce size and format policy on the stored object.'],
        ['How do duplicate object events avoid duplicate processing?', 'Use an idempotent job key based on upload/object version and conditional state transitions.'],
        ['What stops a tenant reading another tenant’s object?', 'Authorize intent creation and download against tenant ownership; use private buckets and scoped keys/policies rather than client-supplied object paths.']
      ]
    }
  },
]

export default casework
