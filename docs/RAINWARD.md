# Walk the rain line

## Follow the water

These optional studies work in the full workshop and Lite. Run `npm ci` and `npm run rainward` with Node 22, then open [Rainward](../_output/rainward/index.html). Reset view clears the studies.

1. Under **Street wall**, compare both stone bonds. Walk into the hall. Drag **Look left or right** to the end in either direction. The small plan shows where the view meets the wall or reaches the street. Select **Face door** to look forward again. Try the same view with the door closed.
2. Choose **Valley plan** and **Detailed roofs**. Switch the roof material, look for the ridge and dormers in **Relief model**, then undo the edit. An unsupported lot keeps its simple roof.
3. In Ashbell, select **Trace the current**. Drag **Travel** or press **Play**. The turquoise marker follows the water. **Stop at marker** holds it 55% of the way down the channel. This marker has no effect on the flood level or the gold walking route. Reduced motion keeps the slider available and disables playback. Escape pauses playback and blacks out the player.
4. Select **Collect rain**. Try both cask sizes, switch eaves and increase the rain event until the cask fills. A ring shows the stored fraction. The diamond above the eave locates the cask in relief. **Bypass** sends the whole event down the drainage path. With moving rain, the event uses the selected instant of the front.
5. Try Trindle Chalk. Its roof drains to a basin. There is no river, so the channel trace is absent. The player preview stays on the last explicit send. The window view, drainage lines and wall experiments belong to the GM.

## More controls

For a smaller download, [Rainward Lite](../_output/rainward/lite.html) keeps the same navigation and printable sheets with a procedural doorway and direct light. Only the full version offers the optional rendering controls.

**Explore the survey**

- In **Valley plan**, turn on **Contours**. Look for one metre of elevation change between lines. Switch to **Relief model** to see where the lines cross the slopes.
- Choose **Winter**. In Ashbell choose the high bridge. **Leave tracks** stamps the verified trip and **Cut path** clears a wider strip. Try **Undo tracks** twice. Tracks last for the current survey. Changing town, roof, season, weather mode or water level clears them. Marks are enlarged for visibility and never open a route.
- For two sample port upgrades run `node examples/port-rehearsal.mjs` and inspect the differences. Use a printed command to apply one change on a temporary copy, reopen it and check rollback. No file is written.

- In **Valley plan**, raise the water, then choose **Moving rain** in Ashbell. The band crosses the valley along the wind direction. The sky is clear at both ends of the 30-second preview. Try 15 seconds in **Relief model**. Moving the slider changes rain, shade and gutter flow without changing the route or game clock.
- Change the selected building’s roof to clay or slate. Switch between plan and relief, then choose **Undo roof**. The edit belongs to this temporary copy. Changing towns or resetting the view discards the edits.
- Open the [measured hall](../_output/rainward/shallow-hall.html) next to the two town atlases. This separate example has fourteen measured steps and an offset side opening. The side opening does not grant a second route.

Use Node 22. After `npm ci`, run `npm run rainward` and open [the full workshop](../_output/rainward/index.html) locally. No server, account or campaign save is needed. Choose **Reset view** to discard the rehearsal. Closing the page forgets it.

1. Stand on the street at dusk. Close the door. Compare the leaf in the plan with the one in front of you. The crossing is unavailable while shut. Open the door and walk through. Block the passage during the walk to return to your last safe position. With reduced motion the walk finishes immediately.
2. Clear the passage, walk in and back, then try Trindle Chalk. The example opening is 2 m wide in both worlds. The route into Trindle is narrower. The artwork follows the measured wall direction. Interiors and furnishings illustrate the opening.
3. In Ashbell Vale, choose **Valley plan**. The shortest route can stop the wider walker. Try the high bridge or raise the water. The low crossing closes at high water. Drag **Follow route** and switch to **Relief model**. A marker traces distance on the same surveyed line. Winter changes cover, never grants passage over ice. Trindle stays dry.
4. **GM atlas** opens local printable sheets with a route ledger when a path is verified. Allow a local pop-up. A blocked route has no highlighted itinerary. Print the static sheets beside the viewer for the initial dry approach via the high bridge. Floor drawings are inferred. Never hand the GM sheets to players.
5. **Send** and **Send still** place a masked plan in the player preview. Moving the GM camera never updates that copy. Use **Blackout** or Escape to clear it. This is a rehearsal pane. A physical display requires a separately reviewed host.
6. **Try full detail** selects baked relief, the reconstructed stone, mapped surfaces, environment light and three lens passes. Compare the carved and low meshes from the hinge camera. Check the stone at street distance before switching to the close camera. Return to the original frame to remove imported models. Reset clears all effects.

If 3D is unavailable the valley plan remains usable. No result here grants permission to replace a real edition. See the [integration and copy guide](RAINWARD-ENGINE.md).

Inside either hall, drag **Hall to landing**. The camera follows a reversible guide along the eighteen steps and the plan shows the current elevation. **Back to door** returns to the crossing. This illustration never changes the player image to an upper floor. At high water in Ashbell, a closed south entrance can still leave a valid way through the west entrance. The single Trindle entrance has no such alternative.
