# Advanced Algorithms — Technical & Academic Documentation

This document describes the four core algorithms implemented in the **Wedding Hall Reservation and Management System (RoyalMandap)** for MSc Computer Science evaluation.

All outputs are computed dynamically from live database records — no hardcoded scores or mock values are used.

---

## Algorithm 1: Intelligent Wedding Hall Recommendation (Weighted Scoring)

- **Module:** `apps/recommendations/services.py`
- **Endpoint:** `/recommendations/`

### Stage 1 — Hard Eligibility Filters (SQL)
Only halls that satisfy essential requirements proceed to scoring:
1. `status = 'APPROVED'` and `is_active = TRUE`.
2. Capacity fit (when guest count `g` is given): `capacity_min <= g <= capacity_max`.
3. Availability (when `event_date` is given): `NOT EXISTS` overlapping booking in `('PENDING', 'CONFIRMED')` for `[start_time, end_time)` (defaults to full day `[00:00:00, 23:59:59)`).

### Stage 2 — Weight Normalization
Configured via `settings.RECOMMENDATION_WEIGHTS` (default: Location `0.20`, Budget `0.25`, Capacity `0.20`, Facilities `0.20`, Rating `0.15`) and normalized dynamically:

$$w_i = \frac{w_i^{\text{raw}}}{\sum_{j=1}^{5} w_j^{\text{raw}}}, \quad \sum_{i=1}^{5} w_i = 1.0$$

### Stage 3 — Component Scoring Functions (`s_i ∈ [0, 1]`)
- **Location:** Exact city match `1.0`, partial/address match `0.75`, state match `0.55`, mismatch `0.15`, unspecified `0.5`.
- **Budget:** `1.0` if `base_price <= budget`; linear decay above budget `max(0.0, 1.0 - 2 * (price - budget) / budget)`; unspecified `0.5`.
- **Capacity:** `min(1.0, 0.5 + 0.5 * (guest_count / capacity_max))`; unspecified `0.5`.
- **Facilities:** `|matched ∩ required| / |required|`; unspecified `0.5`.
- **Rating:** Normalized Bayesian Weighted Rating (Algorithm 3): `W / 5.0` (or `0.5` neutral prior when zero platform reviews exist).

### Composite Score & Ranking
$$\text{Score}(h) = 100 \times \sum_{i=1}^{5} w_i \cdot s_i(h)$$

Results are sorted by `(-score, -bayesian_rating, base_price)`.

### Complexity
- **Time Complexity:** `O(H × F + H log H)` where `H` = eligible halls and `F` = required facilities.
- **Space Complexity:** `O(H)` (single prefetched query + batched 2-query Bayesian rating map).

---

## Algorithm 2: Double Booking Prevention (Interval Overlap Detection)

- **Modules:** `apps/bookings/services.py`, `apps/halls/services.py`, `apps/bookings/migrations/0002_postgres_overlap_exclusion.py`
- **API Endpoint:** `GET /bookings/api/hall/<slug>/availability/`

### Mathematical Formula (Half-Open Intervals)
$$\text{Overlap}([S_1, E_1), [S_2, E_2)) \iff (S_1 < E_2) \land (S_2 < E_1)$$

Using strict inequalities ensures touching intervals (e.g., `09:00–12:00` and `12:00–15:00`) are **allowed**, while partial overlaps, full containments, and duplicates are **blocked**.

### Concurrency & Database Integrity
1. **Application Transaction Lock:** `create_booking_atomic()` and `update_booking_status()` execute inside `transaction.atomic()` with `WeddingHall.objects.select_for_update()` (row-level mutex preventing race conditions across concurrent requests).
2. **PostgreSQL Exclusion Constraint:** Migration `0002_postgres_overlap_exclusion.py` enables `btree_gist` and creates:
   ```sql
   EXCLUDE USING gist (
       hall_id WITH =,
       event_date WITH =,
       int4range(start_seconds, end_seconds, '[)') WITH &&
   ) WHERE (status = 'CONFIRMED');
   ```
   (Safely skipped on SQLite test runs where `btree_gist` is unavailable.)

### Complexity
- **Time Complexity:** `O(1)` per interval comparison; `O(log N + K)` indexed lookup on `(hall_id, event_date, status)`.
- **Space Complexity:** `O(1)` for conflict existence check.

---

## Algorithm 3: Bayesian Weighted Rating

- **Module:** `apps/reviews/services.py`
- **Configuration:** `settings.BAYESIAN_MIN_REVIEWS` (default `m = 5`)

### Mathematical Formula
$$W = \left(\frac{v}{v + m}\right) R + \left(\frac{m}{v + m}\right) C$$

Where:
- `R` = Hall's arithmetic average rating across visible verified reviews.
- `v` = Hall's count of visible verified reviews.
- `m` = Minimum review threshold (shrinkage prior strength).
- `C` = Overall platform average rating across all visible verified reviews.

### Why It Matters
A hall with a single 5-star review (`v = 1`) is pulled toward the platform average `C`, preventing small-sample manipulation while allowing halls with many positive reviews (`v >> m`) to converge toward their true average `R`.

### Complexity
- **Time Complexity:** `O(1)` per score formula; `O(N + H)` batched computation using 2 SQL aggregate queries (no N+1 queries).
- **Space Complexity:** `O(H)`.

---

## Algorithm 4: Verified Revenue Aggregation

- **Module:** `apps/payments/services.py`
- **Endpoints:** `/payments/revenue/admin/`, `/payments/revenue/owner/`

### Integrity Rules
- **Verified Successful Only:** `status = 'SUCCESS'`, `is_verified = TRUE`, `paid_at IS NOT NULL`, `payment_type != 'REFUND'`.
- **Duplicate Prevention:** Unique database constraint on `transaction_id` plus `Count('id', distinct=True)`.
- **Overpayment Prevention:** `record_payment_atomic()` locks the booking row and checks remaining balance.

### Breakdowns
- Daily revenue (`TruncDate('paid_at')`)
- Monthly revenue (`TruncMonth('paid_at')`)
- Yearly revenue (`TruncYear('paid_at')`)
- Hall-wise revenue (`GROUP BY hall_id`)
- Owner-wise revenue (`GROUP BY owner_id`)

### Complexity
- **Time Complexity:** `O(log N + K log G)` using composite index `(status, is_verified, paid_at)`, where `K` = verified payments and `G` = output groups.
- **Space Complexity:** `O(G)`.
