# Phandelver Field 1.2.0 · The west door

[Campaign gallery](https://projects.prisantlabs.com/ttrpg-living-maps/phandelver/) · [Table guide](https://projects.prisantlabs.com/ttrpg-living-maps/phandelver/west-door/) · [Illustrated release history](https://projects.prisantlabs.com/ttrpg-living-maps/phandelver/changelog.html) · [Offline edition](https://github.com/prisant-labs/ttrpg-living-maps/releases/tag/phandelver-v1.2.0)

Start on the green. Follow the hanging sun, open the door and visit the inn. At the stair, save halfway up and restore. Choose Sill view to return in the same tab. For an existing group use the original town or inn links on the gallery. Those visits keep their old viewer and keys.

## Table display

Share only the separate player window. Choose DM mode, reveal a patch, inspect the preview and explicitly send Still, Rain or Soft light. Freeze restores the last approved still. Changes stay private until another send. Blackout clears the player window. Reopen and check the sheet after changing floors or parties. Use the plan if graphics are unavailable.

## Architecture and recovery

The [Field manifest](field-1.2.0.json) pins the exact distribution under phandelver/west-door in the downloadable edition and Pages. Main tracks the distribution contract. The playable files are in the ZIP. This release leaves the Engine 0.5.0 line unchanged. The separate viewer pairs a reference street with a proposed interior at their own landings. It uses dedicated opening and masked-output modules. It does not migrate the original 16 viewers or earlier entries.

For maintainers and agents, verify every listed file with SHA-256 before reusing this edition. Run `node scripts/check-field-1.2.mjs path/to/phandelver/west-door` against a fully extracted folder. A missing or changed byte holds that copy. A pass verifies file identity only. Replay permission, obstruction, stair restore, party isolation and display failures before adopting an adapter. Never infer a hidden route from a matching position. Keep current state separate from the GM-approved drawing and mask. Exclude live saves, notes and review fixtures from every distribution.

To recover, close the visit and reopen the previous viewer via the gallery or [Field 1.1.0](https://github.com/prisant-labs/ttrpg-living-maps/releases/tag/phandelver-v1.1.0). Do not import one edition’s browser storage over another. For a deployment correction restore only the campaign paths through a reviewed forward commit. Preserve the old tag and downloads.
