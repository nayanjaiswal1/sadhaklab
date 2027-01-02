# frontend/components/labs/kinds/debug/mission

## mission-briefing.tsx

### `MissionBriefing`
Not dismissible: Start is the only way in and starts the server-side clock.

## mission-workspace.tsx

### `MissionWorkspace`
Clock state lives above the reset remount so a reset never re-shows the briefing.

### `submitFinal`
Ship and the deadline share it: final Check, then end the session.
