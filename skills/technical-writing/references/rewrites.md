# Rewriting examples

Longer before-and-after examples for the rules in [SKILL.md](../SKILL.md). The systems and numbers are
invented.

## Summary

Before:

> This document describes the migration of `order-worker` and `billing-sync` to the new outbox, adds
> `retry_state`, removes two cron jobs and reduces P95 from 4.1 s to 1.8 s.

After:

> Customers receive an order confirmation as soon as payment succeeds. The shop records each order and
> its message together, so a crash cannot lose the confirmation.

The first version is a change list for people who already know the system. The second says what the
system does and how it works in principle. The changes and the numbers belong in the body.

## Opening paragraph

Before:

> In today's fast-moving environment, reliability matters more than ever. This section will take a look
> at how we approached retries, and why we think the result is a robust solution.

After:

> The sender retries a failed message for 24 hours, then moves it to a dead-letter queue. Each message
> carries an ID that the receiver uses to ignore duplicates.

## Reasoning broken into bullets

Before:

> - Shared queue
> - Imports are slow
> - Interactive requests blocked
> - Split → faster

After:

> Imports and interactive requests share one queue, so a long import blocks every request behind it.
> Giving interactive requests their own queue removes that wait. The cost is a second worker pool that
> stays idle at night.

The bullets drop the words that say why one point leads to the next, and they hide the cost.

## Decision

Before:

> We decided to use polling because it is simpler and better for our needs.

After:

> The client polls every 5 s. A WebSocket would deliver updates sooner, but the page tolerates a delay
> of 10 s, and polling needs no connection state on the server. If the tolerance drops below 2 s, this
> choice should be revisited.

A decision needs the option rejected, the reason, and what would change it.

## Numbers

| Before                             | After                                                                                         |
| ---------------------------------- | --------------------------------------------------------------------------------------------- |
| Latency is 1.2 s.                  | The first response takes 1.2 s at P50 (measured, 400 requests, staging, Mar 3).               |
| It should take around 213 ms.      | It should take about 0.2 s (estimate, from two 97 ms round trips).                            |
| P95 is 2.0 s: 0.8 + 1.2.           | The two steps take 0.8 s and 1.2 s at P95. The total has not been measured.                   |
| The API does not support batching. | The API reference does not mention batching. A test call with two items returned a 400 error. |

## Open points

Before:

> TBD: caching. Needs more discussion.

After:

> **Whether to cache prices.** Caching saves about 40 ms per request, but may show a price that is up to
> 60 s old. The pricing team needs to confirm whether that is acceptable.

## Failure behaviour

Before:

> Errors are handled gracefully.

After:

| Failure                        | Behaviour                                                              |
| ------------------------------ | ---------------------------------------------------------------------- |
| The payment provider times out | The order stays pending. The worker checks its status after 30 s.      |
| The worker restarts            | Another worker takes over the message after the 60 s visibility limit. |
| The database is unavailable    | The API returns 503 and does not accept the order.                     |
