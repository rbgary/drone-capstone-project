<!--
This file was modified on 12/05/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). Records that the planner was taken off the website.
-->

# Mission planner (removed)

Last verified: 2026-12-24 (against the code)

The website used to have a page for planning missions. It was removed on 2026-12-05,
because nothing could fly the missions it saved. Missions are now
[planned](../missions/floor-plans.md) and [flown](../missions/mission-controller.md) in
the desktop app.

## Status

Removed from the website. The addresses `/app/plan` and `/app/zones` now go to the
Dashboard. The code is kept, but not used, for when plans can be shared between the
website and the desktop app.

## How it worked

An operator clicked areas of the room (zones) in the order to visit them, then chose a
height and how long to wait at each. The server built the mission and saved it in the
`missions` table. The agent was meant to pick it up from there and fly it, but that was
never connected.

The missions also use an old format, which the agent can no longer read. The desktop
app's missions have closed rooms and inspection points instead.

### Main files

| File | What it does |
|---|---|
| `web/lib/mission-plan.ts` | Builds and checks a plan. **Still used**: Settings takes the flight limits from it |
| `web/lib/mutations.ts` | `queuePlannedMission` and `cancelMission`, both unused |
| `web/components/mission-planner.tsx`, `mission-queue.tsx` | The page's two parts, unused |
| `web/components/ui/zone-map.tsx` | The map of zones, unused |
| `backend/agent/dronedeck/sync/cloud.py` | `queued_missions` and `claim_mission`, which nothing calls |

## If you bring it back

Build it on the desktop app's mission format, not this one. These lessons still apply:

- **Let the server build the plan.** The page sends only which areas were chosen and the
  settings. Anyone can call the server directly, so a finished plan from the browser
  can't be trusted.
- **The website's checks are only for convenience.** The agent must check the plan again
  before flying.
- **Claiming a mission must be one step.** The database function `claim_mission` does
  this, so two agents can't take the same mission.
- **When cancelling, check that a row changed.** A mission was once reported as
  cancelled just after the agent had taken it, so it would still have flown.
- **Only heights are measured from the takeoff point.** The other two directions use the
  room's own coordinates.
- **The speed of 0.5 m/s is a guess.** The planner used it to decide how long each leg
  takes. Nobody measured a safe limit.
- **Health scores on the zone map were assumed to be from 0 to 1.** Nothing enforces
  that.

## Related

- [Floor plans and missions](../missions/floor-plans.md): how missions are planned now.
- [Auto mode](../desktop/auto-control.md): the mission editor in the desktop app.
- [Operator dashboard](operator-dashboard.md): the pages that are left.
- [Data model](../supabase/data-model.md): the `missions` and `zones` tables.
- [Architecture](../architecture.md#missions-from-the-website): what was never connected.
