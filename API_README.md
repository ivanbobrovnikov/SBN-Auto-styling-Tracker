# SBN shop data API and export (read only)

One shop per API. Each SBN shop (West Berlin NJ, Philadelphia, Sunrise FL, West Palm Beach FL) runs its own tracker with its own data, so each has its own address and its own keys. The sales for a shop live in that shop's tracker.

**This is a read-only copy of the data.** Nothing can be created, changed or deleted through it. POST, PATCH, PUT and DELETE return `403 read_only`. It cannot reach settings, PINs, GHL tokens, payroll, code or accounts.

## Conventions
- Base path `/api/v1`, HTTPS, JSON.
- Money is **integer cents** (`29900` is $299.00).
- Times are ISO 8601 with an offset, business time zone `America/New_York` (`2026-12-10T15:43:00-05:00`). Date filters (`from`, `to`) are New York calendar days, `YYYY-MM-DD`.
- Every record has `id`, `created_at`, `updated_at`, `deleted_at` (null unless deleted; see "Known gaps").
- Errors: `{ "error": { "code": "...", "message": "..." } }`, 422 adds `fields`.
- Lists: `{ "data": [...], "next_cursor": "..." | null }`. Pass `cursor=` for the next page. `limit` up to 500 (default 100).
- Rate limit: 120 requests a minute per key, then `429` with `Retry-After`. A wrong key 20 times from one address locks that address out for 10 minutes.
- No customer names, phone numbers or emails, no notes, no photos. A customer is identified only by `ghl_contact_id`.

## Keys
The shop owner creates a key in the tracker: **More > Shop details > Data access**. The key is shown once and only a scrambled copy is kept. The owner can revoke it at any time and it stops working immediately. Send it as `Authorization: Bearer <key>`.

```
curl -H "Authorization: Bearer $KEY" "https://SHOP-ADDRESS/api/v1/deals?from=2026-12-01&to=2026-12-31&limit=500"
```

## Endpoints (all GET)
| Path | What |
|---|---|
| `/api/v1/locations` | The one location this tracker serves, with its `ghl_location_id` |
| `/api/v1/reps` | Sales reps (current and removed) with commission rates |
| `/api/v1/pay-periods` | Sales rep pay cycle, derived (see below) |
| `/api/v1/deals` | One row per job/booking |
| `/api/v1/handoffs` | Rep changes on a job (see below) |
| `/api/v1/appointment-outcomes` | Arrived, completed, cancelled, no-show and reschedule records |
| `/api/v1/appointment-outcomes/{id}/events` | Every recorded change for that job |
| `/api/v1/summary?from=&to=&rep_id=&location_id=` | Totals |
| `/api/v1/audit-log` | Who asked for what (reads), since the last restart |
| `/api/v1/openapi.json`, `/api/v1/readme` | Docs, no key needed |

Each list also has `/{id}`. Filters on lists: `from`, `to`, `rep_id`, `location_id`, `status`, `ghl_appointment_id`, `updated_since`, `include_deleted` (`true` to include deleted).
`/api/v1/export` always answers `403 scope_required`: the full export is a button for the shop owner (Shop details > Data access > Export all data), which makes a zip of every table as CSV and JSON plus `manifest.json` and this README.

Examples:
```
curl -H "Authorization: Bearer $KEY" "https://SHOP/api/v1/deals?ghl_appointment_id=abc123"
curl -H "Authorization: Bearer $KEY" "https://SHOP/api/v1/deals?updated_since=2026-12-10T00:00:00-05:00&include_deleted=true"
curl -H "Authorization: Bearer $KEY" "https://SHOP/api/v1/appointment-outcomes?status=no_show&from=2026-12-01"
curl -H "Authorization: Bearer $KEY" "https://SHOP/api/v1/summary?from=2026-12-01&to=2026-12-31&rep_id=REPID"
curl -H "Authorization: Bearer $KEY" "https://SHOP/api/v1/appointment-outcomes/o_JOBID/events"
```

## GHL ids: read this before matching
The tracker stores one GHL id per job and, for historical reasons, it is sometimes a GHL **opportunity** id and sometimes an **appointment** id (it moved to appointment ids over time, and the New Jersey shop most of all). So each deal carries:
- `ghl_appointment_id`, `ghl_opportunity_id`: our best reading of the stored id. At most one is filled when the tracker only had one id.
- `ghl_id_kind`: `appointment`, `opportunity` or `none`.
- `ghl_id_verified`: `true` only if the tracker has actually seen this id on a real GHL appointment. **Match on verified ids first.** Unverified ones are a best guess.
- `ghl_id_raw`, `ghl_appointment_id_raw`: exactly what is stored. A `~` and a number at the end (`abc~2`) means a second appointment for the same contact; the part before the `~` is the GHL id.
- `ghl_contact_id`: usually reliable, the safest link between systems.
- Jobs added by hand (walk-ins) have no GHL ids at all. `is_test: true` marks test data.

## Fields
**deals**
- `title`: the appointment title as the tracker currently holds it (kept in sync with GHL); `title_history` lists earlier titles it saw.
- `services`, `vehicle`: worked out from the job's service and title, so the vehicle is a best guess.
- `booked_at`: when the booking/deal closed (used for the in-hours vs after-hours commission rate). `scheduled_for`: the appointment time.
- `amount_cents`: base price plus upsells. `base_price_cents`, `upsell_cents`, `deposit_cents` (deposit typed in the title, e.g. `299-60depo` is 6000).
- `status`: `pending` (not yet happened), `arrived`, `completed` (marked complete, or arrived and paid), `cancelled`, `no_show`. `rescheduled` is not a status on a deal: a moved appointment stays the same deal with a new `scheduled_for`; see `reschedule_count` and the `rescheduled` rows in appointment-outcomes.
- `paid`: the customer's balance has been marked paid in the tracker.
- `commission_*`: see below. `chargeback*`: not tracked here, always null.
- `extra`: every other simple field the tracker keeps on the job, as is.

**reps**: `commission.in_hours_percent` and `after_hours_percent` are the rates in force today. After hours means Sundays all day, and Monday to Saturday before 8:00 AM or from 6:00 PM New York time.

## How commission is worked out
A sales rep earns commission **only when the job's status is arrived**. It is the job's **base price** (upsells are not included) times the rep's rate. The rate depends on `booked_at`: in-hours rate if the deal closed Monday to Saturday between 8:00 AM and 6:00 PM New York time, otherwise the after-hours rate. `commission_estimated_cents` is that figure; it is null for jobs that have not arrived.

**Paid commission is not in this data.** What was actually paid, and when, is recorded in the payroll tracker, which this API does not touch. `commission_paid_cents` and `paid_in_pay_period_id` are always null. `pay_period_id_derived` is the pay period the appointment date falls in, for convenience only.

## Pay periods
Sales reps are paid on a 14-day cycle, Thursday to Wednesday, anchored on the Wednesday ending 2026-08-26. The rows are **computed from that rule**, not stored, including for earlier periods, which may not match what was paid before the cycle was settled. `pay_date` is null (kept in payroll).

## Handoffs
The tracker has no separate hand-off record. The closest thing is a change of the sales rep on a job, which the tracker logs (for example, a different rep re-closing a customer, or an unassigned job being given to a rep). Each of those becomes a handoff row, with `reason` holding the tracker's own label (such as "Sales rep (re-closed by another rep)"). Rows whose reason says "from the title" are the tracker reading a rep's initials from an appointment title, not a person passing a customer on. There is no commission split, so `commission_split` is null. A deal that never changed rep has no handoff rows.

## Appointment outcomes and events
One outcome per job that has an arrived, no-show, cancelled, completed or paid result, plus one `rescheduled` row each time the appointment time was changed (`scheduled_for` is the old time, `rescheduled_to` the new one). `outcome_at` and `recorded_by` come from the edit history and are null if that history no longer reaches back. Events are the tracker's edit history (who changed what, from what to what) plus the titles it has seen.

## Known gaps
- **Edit history is limited** to the most recent 8,000 edits per shop. Older handoffs, reschedules and outcome times are not available. The export's `manifest.json` says how far back it goes.
- **Deleted jobs**: before this export existed, deleting a job removed it completely. Only jobs deleted afterwards appear, with `deleted_at` and `deleted_reason` set. Earlier deletions cannot be recovered. Nothing is hard-deleted from the export tables.
- Commission rate **history** is not kept, only today's rates. Chargebacks, commission splits and paid commission are not recorded here.
- Created/updated timestamps are the best available: `created_at` is the booking time and `updated_at` the latest recorded edit.
- Notes, customer names, phones, emails and photos are excluded on purpose.
- The data is read from the shop's live tracker and cached for under a minute.
