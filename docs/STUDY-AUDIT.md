# Check a library before changing editions

Run a local inventory before adopting a new renderer. Keep the original viewer, map, player handouts and active visits together. The report identifies features worth reviewing on a separate copy. A passing check grants no permission to enable a feature, change the campaign or send a player file.

## First run

Use Node 22 from the repository root after `npm ci`. Choose a new directory whose parent already exists. Run `npm run build` first if `_output` does not exist. Supply one or more JSON files or extracted [table editions](PRESENTATION-ENGINE.md). This example uses two public surveys.

```sh
node scripts/study-audit.mjs _output/review-one examples/port-settlement.json examples/trindle-chalk.json
```

Open `_output/review-one/index.html` offline. The report also contains `report.json` for tools. Both omit map text and paths. Keep a private ordered list of the inputs. Numbers refer to command argument order and then the order of current maps in the edition inventory. Use the SHA-256 values to confirm which bytes were checked.

- **Review** means at least one feature can be considered. Open the row for each feature's requirements, next action and recovery instructions. A map can qualify for walking but lack a compatible upper room.
- **Hold** means retain the current edition. Resolve missing source data, mismatched dependencies or unsupported formats before trying again. A failed campaign check holds the whole directory. No individual sheet is cleared.
- **Coverage** counts candidates within the checked inputs for each feature. A feature unavailable on one map does not disqualify unrelated features. Rows can count toward several features. Artistic quality and playability require separate review.

The command exits with 0 when all rows have candidates, 2 when a report contains a hold, and 1 for an execution error such as an existing output directory. Inspect the per-feature results even after exit 0.

## Preview an upgrade

Run again with `--copies` and a fresh destination. The output folder must be outside any input edition. The following example writes a private study and a receipt.

```sh
node scripts/study-audit.mjs --copies _output/review-two examples/trindle-chalk.json
```

Only compatible surveys and supported relative drawings produce new `study-N.json` files. A survey retains its editable world and gains a [pinned study wrapper](../engine/settlements/detail-edition.mjs). A relative drawing yields approximate footprints and notes on lost information. Its routes, rooms and terrain still require author input. The drawing cannot be recovered from the preview. A pinned study needs no conversion. A campaign directory never generates settlement data. **Keep the preview files private.** They can contain names, geography and notes. An existing directory is refused, including after a partial write.

Compare the same viewpoint in plan, overhead and walk. Check doors, stairs and player visibility separately. Require author review of inferred geometry and GM review of changes to play. To roll back, close the study and reopen the retained original in its own viewer. Keep active visits pinned. No visit, camera, handout or game state is transferred.

## Campaign checks

Use the exact bytes from the extracted release. A checkout that rewrites LF to CRLF can fail verification even when the files look identical. For a local Pages branch, export the specific published revision from Git before extracting it to a new directory.

```sh
git -c core.autocrlf=false archive --format=zip --output=_output/published.zip origin/gh-pages phandelver
```

After extracting under `_output/published`, pass the root containing `presentation.json` and `inventory.json` as a single argument.

```sh
node scripts/study-audit.mjs _output/review-three _output/published/phandelver
```

The [audit](../scripts/study-audit.mjs) checks current adapters, including their scripts and player artwork, with the [presentation verifier](../scripts/presentation.mjs). It compares the installed bundle against the locally built target and records both digests. A mismatch holds the edition. Review the manifests and release provenance separately. Checksums detect inconsistent bytes and do not authenticate a publisher. The audit reads inputs as data and does not execute supplied scripts. Historical single-page inventory entries are counted separately and remain untouched. This test covers presentation only. To evaluate 3D upgrades, supply the editable surveys separately.

## Maintenance

Add each new feature through the [automatic eligibility procedure](ORCHESTRATION.md#automatic-eligibility). The [registry](../scripts/eligibility.mjs) supplies the checks for saved data. The command takes explicit inputs and never crawls a library. Use regular files under 16 MB each. The engine readers impose their own stricter limits. Repeat `node --test tests/study-audit.test.mjs` after changing a reader or edition pin. The tests cover malformed inputs, original preservation, output conflicts, deterministic copies, incompatible budgets, stale bundles and altered player sheets.
