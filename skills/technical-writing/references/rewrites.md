# Rewriting examples

The systems and numbers are invented.

## Summary

Before:

> This document migrates `order-worker` to the new outbox, adds `retry_state`, removes two cron jobs and
> reduces P95 from 4.1 s to 1.8 s.

After:

> Customers receive an order confirmation as soon as payment succeeds, even if a server crashes.

## Opening paragraph

Before:

> Reliability matters more than ever. This section takes a look at how we approached retries.

After:

> The sender retries a failed message for 24 hours, then moves it to a dead-letter queue.

## Reasoning

Before:

> - Shared queue
> - Imports are slow
> - Split → faster

After:

> A long import blocks every request behind it in the shared queue. A separate queue removes that wait.

## Decision

Before:

> We decided to use polling because it is simpler and better for our needs.

After:

> The client polls every 5 s. A WebSocket would be faster, but the page tolerates a delay of 10 s.

## Numbers

| Before                             | After                                                                 |
| ---------------------------------- | --------------------------------------------------------------------- |
| Latency is 1.2 s.                  | The median first response took 1.2 s across 400 requests in staging.  |
| It should take around 213 ms.      | We estimate 0.2 s, based on two round trips of 97 ms.                 |
| P95 is 2.0 s: 0.8 + 1.2.           | The steps take 0.8 s and 1.2 s at P95. The total is not measured yet. |
| The API does not support batching. | The API reference does not mention batching.                          |

## Open points

Before:

> TBD: caching. Needs more discussion.

After:

> Caching prices saves 40 ms but can show a price that is 60 s old. The pricing team decides.

## Failure behaviour

Before:

> Errors are handled gracefully.

After:

> If the payment provider times out, the order stays pending and the worker checks it again after 30 s.
