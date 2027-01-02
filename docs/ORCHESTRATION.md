# Running visual development and engine consolidation

[What the labels mean](DEFINITION-OF-DONE.md) · [Agent checklist](../AGENTS.md) · [Example acceptance record](acceptance/quench-cut.json) · [CI](../.github/workflows/ci.yml)

## Ownership and cadence

Use a stable, identified engine revision for new visual work. Consolidation follows one wave behind. A reviewer can prepare failure cases while implementation proceeds. One person or agent owns each shared interface until it is handed back. Run timed graphics comparisons separately on the same device. The coordinator owns the working register, integration and the final review of external results.

| Event | Required action | If it cannot finish |
| --- | --- | --- |
| Resume or status request | Match the latest record to actual worker state, worktree, files, tests and remote revision. Check for work already in progress. | Mark uncertain work for review. Keep independent items moving. |
| Launch | Record the owner, baseline, scope, location, expected evidence, proposed capability and first failure case. Reserve shared files. | Give a dependency an owner and a condition for resuming. |
| Evidence or blocker | Date a checkpoint. Link the original observation and the latest repeat. Update result, limit and next action. | Record a failed run before retrying. Request a decision only if engineering cannot resolve it. |
| Review | Freeze the candidate. Have someone independent check the brief, implementation, tests, matched views and contrary evidence. | Resolve a hold against a new revision. Repeat affected checks and obtain a new review. |
| Integration | Review the staged paths and notices. Run the checks below. After authorized integration, compare the actual main revision and CI run. | Mark failed or pending CI explicitly. Preserve the last good source and release. |
| Publication | Verify the deployed URL, version, downloads and interactions independently of main. | Leave the last verified release link in place and explain any difference. |
| Close | Choose promotion, another experiment or history. Assign the next test. Verify each wrap and any actual archive receipt. | Report closed and archived separately. Preserve original evidence and pending human trials. |

Each visual assignment returns a playable place and a candidate for reuse. The candidate can be a small rule. For example, the required opening height belongs to the site. Share the measured clearance and rejection behavior. Test a 7.75-foot gap with an eight-foot requirement, a second layout, two levels at identical map coordinates, a moved landing, fixed doors, undo and reopen. Record the actual shortfall and prove a refused edit preserves the last accepted state.

## Verification

Use Node 22. Start from a clean checkout. On a development branch use the actual base commit instead of HEAD when comparing already committed work. Use a Python virtual environment for browser checks. CI pairs Ubuntu 24.04 with Playwright 1.60.0. Before updating either, confirm the bundled Chromium shell installs on the target image and runs both editions.

```sh
npm ci
node scripts/acceptance.mjs HEAD
npm run check
python -m pip install playwright==1.60.0
python -m playwright install --only-shell chromium
python scripts/viewer-smoke.py
```

- **Change coverage.** For shared runtime changes, add or update a JSON file under [acceptance](acceptance/). Copy the Quench Cut format. Use specific source prefixes in `covers`, existing top-level test files and all three documentation paths. Write the claim, counterexample, compatibility policy, visual check, example, owner, limit and next action. For unaffected surfaces explain why. A reviewer must check that the record really covers the change.
- **What runs automatically.** Node tests validate the records, progress rules, geography, rendering data and legacy fixtures. The build produces both editions. On pull requests and pushes to main, CI also compares source with the event base and opens the offline viewer in Chromium. The source comparison covers code, HTML, CSS and JSON in engine, studio and plugins, including untracked non-ignored files locally. It requires a matching, changed record. Documentation alone does not trigger this rule. The rule checks structure and coverage. Reviewers assess meaning.
- **What to inspect.** The [browser exercise](../scripts/viewer-smoke.py) writes captures in `_output/viewer-check/`. Check composition, elevation, wayfinding and the light at the same sample. It walks the copper shop, verifies a ten-foot ascent, tests a rejected save, reopens a flooded survey and disables WebGL. Nonblank pixels do not prove artistic quality. For another scene, add its own checks and keep the older controls.
- **Evidence boundaries.** Compare like devices, camera and renderer settings. For performance, include cold, idle, warmed and interaction controls, full run lengths and collection method. Separate JavaScript heap, resource counts, graphics-process memory and displayed frames. A warning warrants investigation. Preserve failing measurements as well as improvements. Test real phones, printed maps or unaided users before making those claims.
- **Recovery.** If the accepted map changes on refusal, block the candidate. Preserve the failing input, revert to a known good revision in an isolated copy and repeat. If hosted checks disagree with local checks, retain the run URL and failing log, reproduce against the same source, fix and verify. An older green run cannot clear a new revision.

### Settlement checks

After the build, run `python scripts/settlement-smoke.py` with the Chromium environment used by the offline check. Inspect the desktop and portrait captures under `_output/settlement-check`. A private projected district file may be supplied as an additional local argument during an authorized compatibility test. Keep its captures out of public builds. Record the example, source revision, original file status, omissions and resulting evidence separately from general support.

## Working board

The board is a private file built from a single register. The shared scripts and tests survive a new checkout. The coordinator retains the register and evidence in the original workspace. Workers send evidence back instead of writing a second board. Public CI cannot read private files or confirm activity, acceptance or archival.

From a coordinator checkout with the scripts installed, run the following after each checkpoint. An isolated source checkout can use an absolute path to the existing register. The working tree and the board can live in different places.

```sh
node scripts/progress.mjs _local/orchestration/state.json
node scripts/progress.mjs _local/orchestration/state.json --check
```

Open `_local/orchestration/index.html` locally. Reload after a checkpoint. The first command validates and replaces the rendered file. The second fails on drift. Neither command launches or monitors workers. A working or review timestamp older than one hour moves to Needs attention. When returning from an interruption, check actual activity first. Do not refresh timestamps merely to clear the alert.

### Create a register only when none exists

Use the following example in `_local/orchestration/state.json`. Replace the sample details with real evidence and create the referenced handoff. Local links resolve relative to that register within its parent private tree. External links must be HTTPS. The optional `nav` object maps navigation labels to links. Keep private files out of commits, public examples and CI artifacts.

```json
{
  "version": 1,
  "items": [{
    "id": "workshop-clearance",
    "name": "Workshop clearance",
    "updated": "2026-12-30T12:00:00-08:00",
    "owner": "Geography maintainer",
    "session": "queued",
    "maturity": "experimental",
    "engine": "private",
    "ci": "unrun",
    "publication": null,
    "acceptance": "open",
    "examples": ["Workshop"],
    "result": "The lower route stays open below a bridge.",
    "limit": "Only one street has been exercised.",
    "next": "Try a second site with a lower bridge.",
    "links": {"Handoff": "handoff.md"}
  }]
}
```

### Evidence contract

Use one stable ID for a capability. Keep the named evidence keys in `links` exactly as listed below. Include precise source paths or a dated receipt. Use a fresh `updated` time with a timezone when the facts change. Put prior results and decisions in the linked dated run log before overwriting a summary. A follow-up assignment can take a closed capability back to queued while retaining the earlier wrap.

| Field | Values and requirements |
| --- | --- |
| session | `queued`, `working`, `blocked`, `review`, `closed`, `archived`. Closed requires Wrap, Review and `disposition` of `promote`, `experiment` or `history`. Archived additionally needs Archive. |
| engine and ci | `private`, `candidate`, `main`. CI is `unrun`, `pending`, `failed` or `passed`. A CI result needs Source, CI and a full 40-character `revision`. Main needs Source, revision and Main evidence. Verify the run and branch identify that commit. |
| maturity | `experimental`, `verified` adds Tests and Review, `reusable` adds Reuse and two distinct consuming examples, `integrated` adds main and passing CI, `supported` adds accepted scope, User guide, Technical guide, Agent guide and Compatibility. |
| publication | `null` or verified public HTTPS address. Record deployment evidence in the handoff. A private example may still have a local preview. |
| acceptance | `open`, `partial` or `accepted`. Partial and accepted need Acceptance evidence identifying audience, environment, result and remaining limits. |

The validator checks links on disk, fields and promotion prerequisites. It cannot judge a review, visit a remote URL, certify two implementations are independent or confirm a worker is live. Treat those as explicit coordinator duties. If the register is lost, recover the last dated copy, reconcile handoffs, CI and publication and rebuild. Never infer a successful result from a missing record.
