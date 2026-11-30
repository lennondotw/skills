---
name: shared-list-hover-progress
description: Implement or review row hover highlights that carry fade-in progress across a list. Use when quickly moving between items should preserve highlight intensity and returning after an idle gap should start a fresh fade.
---

# Shared List Hover Progress

Give each list one fade-in clock. Give each row its own overlay opacity so the departing row can
fade out while the arriving row picks up the current intensity.

- **Enter a row.** On the first entry, start progress at zero and animate toward one. Set the
  active row's opacity to the current progress immediately, then forward updates to that row.
  Moving between descendants of the same row leaves the clock alone.
- **Leave a row.** Release it as the active row, record the departure with a monotonic clock, and
  fade its overlay to zero from its displayed opacity. Let the list's fade-in clock continue
  toward one during the gap. Ignore a late leave from a row that already handed off ownership.
- **Enter again.** Measure the gap since the last active row was left. With a one-second reuse
  window, a gap of 1,000 ms or less inherits the running or completed fade. A longer gap starts
  a fresh fade from zero. Cancel any outgoing fade on the newly active row before writing its
  opacity. The expiry check can run on entry.
- **Scope the effect.** Only participating rows claim the shared progress. Paint the highlight on
  a non-interactive overlay so its opacity leaves text, hit testing, and layout intact. Keep press
  scale independent. For reduced motion, apply the opacity endpoints immediately.

## Verify the handoff

Slow the animation enough to leave A midway through its fade. Move directly to B and check that B
starts at the shared intensity while A fades out. Reverse back to A before its exit finishes and
check that the old exit cannot dim it. Once the fade has completed, leave the rows for 900 ms and
re-enter: the highlight should appear fully lit. Repeat with a 1,100 ms gap and check that it
fades in from zero. A second list should start with its own cold fade.
