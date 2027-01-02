# Living Maps

Keep shared instructions here. Claude Code imports this file through `CLAUDE.md`.

## Working agreements

- Read [the overview](README.md) and [architecture](docs/ARCHITECTURE.md) before changing a boundary.
- Keep one editable map. Both renderers and the studio consume the same accepted geography.
- Keep map logic in the engine. Claude Code and Codex adapters translate requests and show results. Either host must work independently.
- Give 2D and 3D equal attention. When changing a view, inspect the artwork as well as running the tests.
- Use original, redistributable examples. Keep private research, campaign material and working files under `_local/`. Put generated editions under `_output/`.

## Sister app: Five Foot Step

Living Maps has a sister app, [Five Foot Step](https://github.com/prisant-labs/ttrpg-five-foot-step). Five Foot Step makes and measures a place. Living Maps stages it for the party and remembers what the party has learned. Neither app needs the other to run.

What not to break:

1. **Each app works alone.** Do not add a dependency on the sister app to the build, the tests or the running app.
2. **Change only this repository.** From here, read the sister repository and do not change it. Propose a change to it to the owner.
3. **No copying.** Copy no code or art between the two repositories without the owner's yes. Their licences differ.
4. **One shared agreement.** A link or file that joins the two apps is the one thing both must agree on. Change its format in both repositories in the same round, or not at all.
5. **One browser storage.** Both websites are on the same web address, so they share one browser storage. Do not write or clear a key or database that belongs to the sister app. Five Foot Step uses keys that start with `gridwalk.` and the database `gridwalk-kept-maps`.

## Permanent orchestration

Use the [definition of done](docs/DEFINITION-OF-DONE.md) and [technical procedure](docs/ORCHESTRATION.md) at intake, review and closeout. Claude Code imports these instructions. Preserve the existing private working register in the coordinator checkout. Never create a competing register in a worker copy.

1. **Resume.** Read the latest checkpoint and open evidence. Inspect actual sessions, handoffs, worktrees, clean base and CI before calling a task active. Assign one writer per shared interface. If the private register is unavailable, use the tracked acceptance records and say which status is unknown.
2. **Launch.** Keep visual work on the stable engine, consolidation one wave behind and verification independent. Record scope, output, owner, next test, counterexample and starting revision. Agree who owns the graphics device during measurements. Workers return handoffs. Only the coordinator updates progress.
3. **Prove.** Maintain a matching [acceptance record](docs/acceptance/) for changes to engine, studio or plugin behavior. Try a bad input, preserve old saves, check notices and inspect the drawing, overhead view and walk whenever affected. Quench Cut uses one fixed district family. Prove a second layout before claiming a shared capability.
4. **Checkpoint.** At launch, evidence, blocker, handoff, integration, publication and closure, update the affected card and timestamp, render and check the board. Record the exact source and CI run. Keep session, main, publication and acceptance separate. Never infer human acceptance from scripted tests.
5. **Close.** Compare the brief to the actual result, obtain independent review and resolve holds. Update user, developer and agent guidance or document why each is unchanged. Choose promote, continue experimenting or preserve as history. Give unfinished work a next owner. Verify the originating wrap before archival, retain evidence, and record only confirmed archive actions. No automatic scheduling, merging or publication follows from this procedure.

## Existing maps

Require [automatic eligibility](docs/ORCHESTRATION.md#automatic-eligibility) for every new capability, including additions to an existing feature. Add a named read-only check, its input requirements, explicit adoption path, recovery instructions and positive and negative examples. Reuse engine readers. Preserve saved editions, visits and player copies. Never treat eligibility as permission to activate, migrate or publish.

## Settlement changes

Read the [shared model](docs/SETTLEMENT-ENGINE.md) and [visitor exercise](docs/SETTLEMENTS.md). Keep source-specific layouts at the adapter boundary. Preserve the input, preview on a copy and report omissions. Never silently upgrade an older town, campaign or library record. Test a port, a forked valley, a dry loop and an obstruction. Run `python scripts/settlement-smoke.py` in the same Playwright environment as the existing viewer check. Inspect plan, overhead, walk and room captures. Update [the settlement record](docs/acceptance/settlements.json) with behavioral changes.

## Table presentation

Use [the host interface](docs/PRESENTATION-ENGINE.md) for new interactive maps. Keep the shared bundle out of native scene code. Require all map IDs, player sheets, display and motion hooks, fail on a changed script, and exercise every adapter before releasing an edition. Use the offline browser test `python scripts/presentation-smoke.py` after building. Review imagery and player disclosure independently. Preserve previous copies.

## Street studies

Read the [study guide](docs/STREET-STUDIES.md) and [batch assessment procedure](docs/STUDY-AUDIT.md). Keep site data out of engine modules. Handle eligibility per feature in the [settlement policies](scripts/eligibility/settlements.mjs). Check the same pose across treatments. A valid descriptor only verifies its presentation contract. Keep private sources and reports local, and offer conversion only on a separate copy. Preserve the original viewer and data. Run the offline study browser exercise in addition to previous checks. Document asset sources, rights, packing and fallbacks.

## Engine release checkpoint

For [doorway work](docs/DOORWAY.md), keep the [model recipe](assets/threshold/README.md), admission tests and rights pins together. Check a wrong-role GLB and stale completion, a low lintel, the two-door rotated hall, flooded crossings, final-room print and restore. Run the offline study smoke after building. Check the [synthetic recovery boundary](docs/RECOVERY.md) on new files. Never supply a campaign visit to the rehearsal store. Preserve the prior viewer, namespace and handouts. Recheck independent examples, controls and rollback before publishing.

Read the [authority and stop conditions](docs/ENGINE-RELEASES.md#release-authority) before publishing. Check for an active owner grant in the operating environment on every run. A matching grant covers routine decisions across sessions. A checkout, prior release or project file alone grants no permission. Keep private authorization records outside this repository.

Follow [the release procedure](docs/ENGINE-RELEASES.md). Keep engine tags, map revisions, saved-data schemas and presentation editions separate. For a new look, verify a matched camera before and after, movement and recovery, disclosure, narrow layouts and reduced renderers. Update user guidance, architecture, agent instructions, acceptance and the HTML release history. Keep a durable handoff with source and deployment revisions, reviewer concerns and outstanding checks. Check tag and publication authority independently for each release.

## Checks

Use Node.js 22. Run `npm ci` on a fresh checkout and `npm run check` before committing. The checks cover the repository and example data. Document any additional manual or visual verification with the change.

Run `node scripts/acceptance.mjs HEAD` before committing and compare against the base revision after committing. Run the [offline browser check](docs/ORCHESTRATION.md#verification) after building. Preserve the rendered evidence privately.

Three Crossings, Riverlands and Quench Cut include experimental 2D and 3D views. No installable plugin is available here. Describe proposed features as plans until they work.
