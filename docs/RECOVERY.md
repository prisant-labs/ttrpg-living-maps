# Restore a rehearsed edition

January 1, 2027 · [Command adapter](../scripts/recovery.mjs) · [Engine source](../engine/settlements/recovery.mjs) · [Tests](../tests/recovery.test.mjs).

These tools operate on **private synthetic copies**. They do not read a browser, modify an installed map, install an AI plugin or enable a campaign migration. Use a single writer in a private, local folder without links. Keep that folder private. The report contains only counts and digests. The retained copies can contain map names and notes.

## Explore safely

From a Node 22 checkout run `node scripts/recovery.mjs inspect examples/trindle-chalk.json`. Compare the review type, unchanged geometry and source and study hashes. Substitute its previewDigest in `node scripts/recovery.mjs copy examples/trindle-chalk.json _output/my-trial DIGEST`, with _output already present and a fresh trial directory. Repeating an identical copy is a no-op. The original and study JSON files are independently retained. District drawings have only approximate footprint previews and explicit losses. A previously pinned study must still satisfy the current reader.

Use `node scripts/recovery.mjs status _output/my-trial`. Review the result before selecting the study. If chosen, run `node scripts/recovery.mjs activate examples/trindle-chalk.json _output/my-trial APPROVAL` with the exact current approval value. To select the retained source again, use `node scripts/recovery.mjs restore _output/my-trial NEW_APPROVAL` with the next value. Each action appends an immutable choice directory. No existing map path or live visit pointer is replaced. Only the local report's selection changes. An approval is an explicit concurrency check and requires operator intent. It does not authenticate the operator.

## Paused journeys

The optional visits file must use schema `guided-rehearsal/1`, edition matching the endpoint file's exact SHA-256 and a parties array of one or two unique synthetic A and B records. Each record allows only party, target, metres and closed edge IDs. The read-only preview compares route IDs and position, height and yaw at the given distance before and after. Ineligible examples include a missing stop, disconnected route, private extension, discovery rule, free pose, stair or unsupported player payload. Relative district projections have no visits. Keep these in the original reader.

Pass the same visits path after the other arguments for inspect, copy and activate. On an active rehearsal copy, compare a changed visit with `node scripts/recovery.mjs compare-visit DIR UPDATED_VISITS`. Its edition must reference study.json. Confirm with `node scripts/recovery.mjs advance DIR UPDATED_VISITS APPROVAL`. The previous roster must match. Select the study's initial pause without changing the selected map via `node scripts/recovery.mjs rewind DIR REWIND_APPROVAL`. Restore selects the retained source and original visits. Later synthetic play remains in the immutable choice folders. See [test inputs](../tests/recovery.test.mjs) for concrete examples.

## Integrity limits

The original input and visits are re-read at copy and activation. Work is staged in sibling folders, each file flushed and rechecked. An incomplete staging folder is ignored. Missing, altered or nonsequential committed choices stop recovery. Reopen the retained original if a staged copy is damaged. Use a new destination after an interruption. Preserve the prior directory for investigation. This is a single-writer rehearsal, without a durable database transaction or simultaneous remote locking. Only supported file families are accepted. A release will need trusted artifact and deployment receipts separately.

The suite exercises actual CLI invocations plus imported Claude Code and Codex entry functions. It does not claim installation or invocation through running products. No real visits, secrets, model calls or network actions were needed.

The [separate transfer run](transfer.log) used the [real four-world exercise](recovery-transfer.mjs) against Ashbell Vale, Hearth Tor, Trindle Chalk and Vesperreach. Each map supplied two synthetic guided visits. Each retained source and original visit digest survived replay, local activation and restore.
