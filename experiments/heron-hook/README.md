# Heron & Hook

[Walk through Larkweir](https://projects.prisantlabs.com/ttrpg-living-maps/labs/heron-hook/) · [Street survey](street.json) · [Door locations](link.json) · [Sample room](room.mjs)

Can a party return to an inn on another evening, find the same upstairs room and leave by a different door? In the hosted walkthrough, walk in from Bridge Street, change the room, then take the kitchen exit. Return the next night and try both doors. Reload to start over. WebGL 2 is required for the walk.

## What the walkthrough demonstrates

The street and its two doors share a single measured footprint. The north door leads to the street and the south door faces the stable yard. The survey keeps a depth of 26 feet. Five rows of five-foot squares account for 25 feet indoors. The yard lies outside those rows. The lock belongs to one evening, so it changes neither wall.

The [exchange module](../../engine/heron-hook/exchange.mjs) checks the town revision, map bytes, arrival floor and exit before applying a return. The caller also checks that the landing is clear. A refusal leaves the departure open for another exit. The module is scoped to this specific survey and the Labs room. It assumes the host supplies a trusted survey and keeps its own accepted session. A matching digest detects file mismatches and does not establish authorship.

The public room simulates the encounter side locally. A separate automated trial used real files between Living Maps and Five Foot Step. In that trial the upstairs edits survived a restart, Living Maps refused a locked kitchen, and the same trip ended at the front door. Whether switching tools saves time at a real table is still open.

## Run the checks

With Node 22, run `npm ci` and `npm run check` from the repository root. The [tests](../../tests/heron-hook.test.mjs) cover both evenings, stale files, moved doors, blocked exits, replay and restoration. The renderer runs separately on the Pages branch. The sample contains no saved session or browser storage.
