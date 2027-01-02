# Maintaining a visual engine preview

[HTML history](https://projects.prisantlabs.com/ttrpg-living-maps/releases/) · [Human guide](STREET-STUDIES.md) · [Change log](../CHANGELOG.md) · [Acceptance](DEFINITION-OF-DONE.md) · [Agent checklist](../AGENTS.md)

## What the number promises

Engine 0.5.0 preview adds the [doorway workshop](DOORWAY.md) with five sample surveys, a rotated building, seasonal routes and printable rooms. Its optional graphics share a single renderer per study canvas across changes of scenery. The [recovery tools](RECOVERY.md) exercise separate editions in source. The survey, study and presentation versions below stay the same. Use the [earlier kit](https://projects.prisantlabs.com/ttrpg-living-maps/releases/0.1.0/) for a previous session.

Engine 0.1.0 is a pre-1.0 preview, tagged `engine-v0.1.0`. The four-survey download demonstrates one feature group. The source tag contains the editors, engine, tools and test suite. The viewer bundles its scripts, fonts and textures for offline use. No npm package is published. The separately hosted map companion contains no changes to the campaign's recorded version.

| Boundary | Compatibility rule |
| --- | --- |
| Engine and viewer | Bump the patch for compatible fixes and the minor for new visible capabilities or breaking preview changes. Document breaks and a recovery path. Never replace a published kit or move a tag. |
| Data | A version 1 survey, a settlement-study/1.0.0 copy and a 1.1.0 presentation descriptor serve different readers. An engine number changes none of them. Check each feature via [the audit](STUDY-AUDIT.md). |
| Installed maps | New readers can detect candidates. Require a checked copy, editor or GM review where specified, and explicit adoption before replacing an edition. Old bookmarks and saves keep their original meaning. |
| Player window | Use reviewed handout pixels and explicit sends. Never promote a camera feed, GM overlay, visit or style choice to a player image. |

## How styles are applied

In [study profiles](../engine/settlements/detail-edition.mjs), `illustrated` and `painted` use detailed architecture plus a full-screen pass. `full` is Realistic with the material library and environment. The older `miniature` query retains the original simple model under Compare. It is the reference image for the street comparisons. All use the same survey, route and pose. Changing profile disposes and rebuilds drawing resources. The walk model, doors and floor stay in the controller.

The [host adapter](../engine/styles/campaign.mjs) uses `?style=illustrated`, `miniature`, `realistic` or `full` (Field). The first three have the same user-facing meaning as in the study, with different fidelity. [Scene lighting](../engine/styles/scene.mjs) wraps a matching scene and camera, adjusts existing light intensity and eligible opaque standard materials, then restores them in a finally block. It cannot add new models or maps. [Finishing](../engine/styles/finish.mjs) preserves an input frame per WebGL context. A custom renderer supplies only pixels. The software surface and static relief use CPU pixel transforms. The painted look approximates focus by screen height. None of these approximations measure physical focus distance. Plan linework and disclosure layers stay independent.

For the supported Field host, use the exact reviewed archive, preserving line endings, with a new sibling destination. Use only trusted inputs. Digest checks detect changes relative to a reviewed build. They cannot establish authorship.

```sh
node scripts/study-audit.mjs new-report field-source
node scripts/style-kit.mjs field-source new-style-copy
node scripts/presentation.mjs --verify new-style-copy
```

The adapter pins the source manifest, inventory and gallery, verifies dependencies and player drawings and gives the sibling a different storage prefix. The separate guide lists all active maps. A changed host requires review of its startup, frame lifecycle, storage, handouts and discovery rules before accepting new digests. Keep originals and historical plates out of the upgrade count. A raw descriptor cannot authorize installation.

## Release authority

Separate permission to publish from the evidence that a candidate is ready. A maintainer can delegate routine version selection, commits, pushes, merges, Pages, new tags, GitHub releases and downloadable kits through an explicit standing grant. Recheck the grant against the repository, release line, action and version each time. Honor any pause or revocation. Without matching authority, obtain the owner's approval before publication.

- Keep the engine and each campaign on independent version lines. A patch or minor release within a delegated line can proceed on passing evidence. Publish pre-1.0 engine versions as previews.
- Refer the first stable 1.0, subsequent major releases, destructive migrations, licensing and commercial distribution changes, purchases and irreversible changes to a published release to the owner. Never force-push or rewrite shared history. Use a new corrective version for a published defect.
- Keep the usual merge checks and all their stop conditions. A successful merge does not establish tag authority. Recheck the exact integrated commit, CI, version and tag availability immediately before publishing. If the source changes, repeat the review against the new revision.
- Record the decision basis, evidence, source and deployment revisions, release URL, artifact digests and rollback in the private handoff. Keep credentials, private approvals, operator paths and internal logs out of packages, public notes and source control here.

## Release review for a solo maintainer

1. **Record a baseline.** Assign one integrator. Save the actual base, scope, eligible inputs, first failure case, open decisions, next action and evidence locations outside chat. Keep private inputs and session records off the public branches.
2. **Test the claim.** Run `npm ci`, `npm run check`, `node scripts/acceptance.mjs HEAD` before commit and repeat acceptance against the base after commit. Exercise the [offline browser checks](ORCHESTRATION.md#verification) in CI. Keep a rejection test for every new capability. Check prior saves, an unsupported source, loss of graphics and restoration.
3. **See it.** Capture plan, overhead and eye level. Match route distance, pose, light, viewport and edition. Change one variable for an individual effect. Show the original frame, named result and limitations in HTML. Check nonblank content and a return to baseline inside the scene, excluding controls. Include player blackout and withheld edits when disclosure is involved. Compare a second world and narrow controls. Report hardware measurements separately.
4. **Review the actual kit.** Get an independent review. Resolve holds or record the remaining limit. Extract the ZIP into a fresh directory, disable networking, open the viewer and check notices, file sizes, layouts and controls. Record SHA-256. Check any previous and replacement windows together.
5. **Keep three readers current.** Link user instructions and examples, architecture and data compatibility, and agent commands with stop conditions from the same change. Update Markdown history and the HTML index, navigation, sitemap and progress record. Record unsupported features as deferred.
6. **Ship and verify.** Verify permission for the target, version tag and release. Prefer a green exact revision. Link the downloadable archive, digest, public before/after and rollback. Re-download and verify the asset, check live HTML, images and sample interaction and record both source and deployment revisions. Mark anything pending explicitly.
7. **Recover.** Restore a prior viewer with its own saved state. Publish a corrective version or a targeted forward fix if the build fails. Retain original URLs and evidence. Wrap completed work after review. Archive only the sessions whose deliverables and remaining responsibilities are accounted for.
