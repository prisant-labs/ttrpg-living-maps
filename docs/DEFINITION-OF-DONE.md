# When is a Living Maps feature ready?

**Start with a place. Try one change. Check what survived.** In [Quench Cut](QUENCH-CUT.md), extend the awning at the copper bench. Has the shadow moved? Can you still get through the door? Save, undo and reopen. The awning should be back, the doors should stay put and the marked bench should still be in shadow.

That is evidence for one workshop. Before we call the rule reusable, a different place must be able to use the same code.

[Try the bench](https://projects.prisantlabs.com/ttrpg-living-maps/quench-cut/?wave=13&view=bench&lock=1) · [Engineering procedure](ORCHESTRATION.md) · [Agent instructions](../AGENTS.md)

## What happens to maps I already have?

**Check eligibility automatically. Activate changes only by choice.** Every new engine capability must explain which existing maps can use it, what data it needs, how it was tested and how to return to the original. When a map is assessed, every registered check runs. Missing or unsupported data must leave the map alone and explain what is needed.

For example, an older district drawing can qualify for a preview of building shapes. Its outlines tell us nothing about safe walking routes. The author reviews the approximation on a copy. The original drawing, notes and active game stay where they were.

Visual options start off for older maps. Conversions produce a separate edition. Authors review inferred content. If sight lines, movement or player knowledge could change, the GM reviews the change before play. Saving, switching a group and distributing a player copy are separate decisions.

[Check one saved map locally](ORCHESTRATION.md#automatic-eligibility). This covers registered input formats. Previously exported viewers stay as distributed. Library-wide scanning and migration are future work.

## Read a progress card in 30 seconds

1. **Read the result and Next.** These say what changed and which check matters next. The owner is responsible for that check. “Queued” means nobody has been assigned to execute it yet.
2. **Check the time.** Each time belongs to a recorded checkpoint. “Check activity” means the last working report is over an hour old. The work might be running, paused or finished. Confirm with the owner or current run before relying on it.
3. **Look at the four answers below.** Open Evidence and examples to inspect the actual work. A green build cannot answer every question.
4. **If you have only a minute**, use Needs attention. It collects blocked work, failed CI and old working reports. Most of these belong to engineering. Open acceptance items can wait unless they block the claim you need.

| Question | What a card can tell you | What to inspect |
| --- | --- | --- |
| Has the assignment ended? | Session shows queued, working, review, blocked, closed or archived. | A handoff, verified wrap and, for archive, a receipt. |
| Can a fresh checkout build it? | Engine shows private, candidate or main. CI reports checks for one recorded revision. | Source, main revision, test output and the actual CI run. |
| Can I try it? | Publication links to the released example. Local experiments may have a separate preview under evidence. | Which edition is live and which interactions it supports. |
| Who has tried it? | Acceptance stays open, partial or accepted for the stated scope. | Observed use, device and print checks where applicable, remaining limits. |

**Example.** A district can be public and built from main while its general clearance rule remains unproven outside that district. A test session can be closed while a physical phone trial is still open. Read the claim on the card before interpreting its label.

## Five levels of evidence

| Level | What earns it | What would hold it back |
| --- | --- | --- |
| Experimental | A runnable example with a narrow claim and a known limit. | An idea alone stays in planning. |
| Verified | A reproducible test, a case that should fail and independent review of the same work. Include rendered comparisons for visual changes. | A video with no way to repeat the edit. |
| Reusable | Two genuinely different layouts call the same rule. Keep place-specific dimensions and art in their inputs. | A second seed, reskin or town-specific branch. |
| Integrated | All earlier evidence plus a main revision, passing CI at that revision, clean build and compatibility check. | A private checkout, pending CI or changed behavior without a migration path. |
| Supported | Explicit acceptance for the stated audience, evidence for claimed devices, user and engineering guides, agent guidance, ownership and recovery instructions. | An unobserved first-time task or missing upgrade instructions within the claimed scope. |

The level describes the **capability**. The Engine field separately records where the source lives. A useful example can ship long before its underlying rule reaches Integrated. A regression reopens the affected check. Preserve the prior evidence and date the new result.

## What to look for in a visual review

- **Plan** · Find both entrances, distinguish levels and follow a route without relying on color alone. Try the drawing without 3D.
- **Bird’s-eye** · Check the adjoining street, roofline and clearances from above. Compare the same revision and lighting.
- **Walk** · Enter from the street. Check eye height, stairs, visibility and the return route. Look for geometry that blocks movement or slices through the camera.
- **Edit** · Match the before and after camera, verify the intended change and identify something nearby that should stay fixed. Try a bad edit. Reopen a real earlier save.

Flag an issue with the edition, device, view, original save, exact step, expected result and what happened. A still image is useful evidence of appearance. For a movement defect include the route and starting position.

## How work keeps moving

Visual development continues on the last stable engine. In parallel, one maintainer brings a proven idea from the previous wave into shared code. A separate reviewer tries to break it. The coordinator keeps the evidence and next owner visible, even when the original conversation ends.

The working board lives at `_local/orchestration/index.html` in a coordinator checkout. It is private. In a public checkout, the [acceptance records](acceptance/), [change history](../CHANGELOG.md) and [CI workflow](../.github/workflows/ci.yml) describe what can be checked. [Set up or recover a board](ORCHESTRATION.md#working-board) for ongoing work.
