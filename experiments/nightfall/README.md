# Nightfall · The last star of Saltwake

[Play the two-minute walk](https://projects.prisantlabs.com/ttrpg-living-maps/labs/nightfall/walk.html) · [Watch the silent film](https://projects.prisantlabs.com/ttrpg-living-maps/labs/nightfall/#film) · [Compare all twelve pairs](https://projects.prisantlabs.com/ttrpg-living-maps/labs/nightfall/#gallery) · [Print the chart](https://projects.prisantlabs.com/ttrpg-living-maps/labs/nightfall/Gannet-Sound.pdf)

Can the same harbour read clearly from a distant ridge, on foot and on a chart, even as a working gate changes the route? This experiment follows one survey from the Sun Key to Lantern Pier. The hosted prototype runs separately from the shared engine in this repository.

## Three places to look

| Moment | What changes | Open the same instant |
| --- | --- | --- |
| 0:10 · Landfall | The outer water and the harbour meet at the same height. Look for an uninterrupted reflection below the town. | [Walk](https://projects.prisantlabs.com/ttrpg-living-maps/labs/nightfall/walk.html?t=10) · [Chart](https://projects.prisantlabs.com/ttrpg-living-maps/labs/nightfall/walk.html?t=10&map) |
| 1:00 · Crossing | The waterwheel has lifted the gate. The profile below the chart shows 6.9 feet of clearance above the boards. | [Walk](https://projects.prisantlabs.com/ttrpg-living-maps/labs/nightfall/walk.html?t=60) · [Chart](https://projects.prisantlabs.com/ttrpg-living-maps/labs/nightfall/walk.html?t=60&map) |
| 1:57 · Fire Heron | The lanterns lead the eye out past the pier. Find the bird over the same stretch of water on the chart. | [Walk](https://projects.prisantlabs.com/ttrpg-living-maps/labs/nightfall/walk.html?t=117) · [Chart](https://projects.prisantlabs.com/ttrpg-living-maps/labs/nightfall/walk.html?t=117&map) |

Press **M** to change views. The walk needs WebGL 2. For a still sequence use Back and Next. The private chart shows the path and gate state, so use the printable chart for a group that should discover the way on its own.

## Repeat the visual comparison

[frames.json](frames.json) records the time, camera, light, gate state and star location for each pair. Coordinates use survey feet. The camera's vertical coordinate measures the path under the observer, with the eye 5.55 feet above it. Yaw and pitch use radians, vertical field of view uses degrees, and hour is local scene time in decimal hours. JPEG reference images are 1280 × 720 at canvas quality 0.96.

The optional [comparison script](compare.py) uses Python 3, Playwright and its bundled Chromium with WebGL 2. With those available, run this from the repository root. Choose a new output directory each time.

```sh
python experiments/nightfall/compare.py --output _output/nightfall-check
```

The script loads the published walk, seeks each moment twice, checks the recorded state and compares the resulting JPEGs against the gallery hashes. To check a candidate, pass `--url` with the address of its full-graphics walk. The candidate must expose the same Nightfall playback controls. The comparison runs separately from the offline Node test suite.

A difference exits with status 1. Check the reported camera and scene state first. Then compare the images side by side. Browsers, graphics drivers and font rasterization can change pixels even when the geography is unchanged. An exact match confirms reproduction in that environment. Only a human trial can establish whether the route is easy to follow.
