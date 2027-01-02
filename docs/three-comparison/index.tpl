<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="description" content="An interactive comparison of the Living Maps settlement engine with a small plain Three.js implementation. Compare paired renders, change a route and inspect the code.">
<title>Living Maps &amp; Three.js · What the engine adds</title>
<style>
:root{--paper:#f7f5ed;--ink:#132f32;--quiet:#4e6462;--green:#12594f;--brass:#a45225;--rule:#cdd3c6;--night:#0f3034;--gold:#ffcf83;--white:#fffef9}
*{box-sizing:border-box}html{scroll-padding-top:16px}
body{margin:0;background:var(--paper);color:var(--ink);font:16px/1.56 "Segoe UI",system-ui,sans-serif}
main,.bound{width:min(1160px,91%);margin:auto}
header{background:var(--night);color:var(--white);border-bottom:3px solid #dca457}
header .bound,nav,.line,.switch,.keys,footer .bound{display:flex;align-items:center;justify-content:space-between;gap:10px 22px;flex-wrap:wrap}
header .bound{padding:13px 0}
.brand,h1,h2,h3,.reading,.figure-no{font-family:Georgia,"Times New Roman",serif;font-weight:400;letter-spacing:-.035em;line-height:1.11}
.brand{display:flex;align-items:center;font-size:26px;gap:10px}.brand b{color:var(--gold);font-size:31px}
a{color:var(--green);text-underline-offset:4px;text-decoration-thickness:1px}
header a,footer a{color:inherit;text-decoration:none}nav,footer{font-size:14px;font-weight:600}
a:hover{text-decoration:underline;text-decoration-thickness:2px}
a:focus-visible,button:focus-visible,input:focus-visible,summary:focus-visible{outline:3px solid #d88730;outline-offset:3px}
nav a:last-child{color:var(--gold)}
h1{font-size:clamp(38px,4.75vw,68px);margin:8px 0 12px}h2{font-size:clamp(32px,3.6vw,49px);margin:7px 0 13px}h3{font-size:27px;margin:6px 0 10px}
p{margin:0 0 13px;max-width:76ch}.intro{padding:34px 0 22px}.intro p{font-size:clamp(17px,1.5vw,21px);line-height:1.45;max-width:93ch;margin-bottom:0;color:#334f4d}
small,.eyebrow,.pill{font:700 11px/1.45 "Segoe UI",system-ui,sans-serif;letter-spacing:1.65px;text-transform:uppercase;color:var(--brass)}
section{border-top:1px solid var(--rule);padding:42px 0}section#compare{padding-top:0;border:0}
.line{margin:0 0 12px}.switch{gap:3px;padding:4px;border:1px solid #c9d1c4;background:#eeeede;border-radius:9px;justify-content:start;width:fit-content}
button,select{font:600 14px/1.4 "Segoe UI",system-ui,sans-serif;border-radius:6px;border:1px solid #bdc9ba;padding:9px 14px;cursor:pointer;background:var(--white);color:var(--ink)}
.switch button{border:0;background:transparent;padding:8px 15px}
button[aria-pressed=true]{color:white;background:var(--green)}
button:hover{box-shadow:inset 0 0 0 1px #738a7b}
.info{font-size:14px;color:var(--quiet)}
figure{margin:0}img{display:block;width:100%;height:auto}.wipe{--cut:45%;width:100%;aspect-ratio:1600/750;position:relative;overflow:hidden;border-radius:12px;background:#c6d0bf;isolation:isolate;box-shadow:0 1px 0 #16302b24}
.wipe img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
#before{clip-path:inset(0 calc(100% - var(--cut)) 0 0)}
.wipe input{display:block;position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:ew-resize;margin:0;z-index:4;touch-action:pan-y}
.wipe:focus-within{outline:3px solid var(--brass);outline-offset:4px}
#seam{pointer-events:none;position:absolute;top:0;bottom:0;left:var(--cut);width:2px;background:var(--white);box-shadow:0 0 4px #19383344}
#seam span{position:absolute;top:50%;transform:translate(-50%,-50%);border:2px solid white;background:#113737;color:white;width:46px;height:46px;border-radius:50%;font-size:24px;display:grid;place-items:center;box-shadow:0 2px 12px #1234}
.badge{position:absolute;top:16px;left:16px;background:#112f33ed;border-radius:6px;color:white;font-weight:600;padding:6px 12px;font-size:14px;pointer-events:none}
.badge.right{left:auto;right:16px;background:#fbf6e8f5;color:var(--ink)}
figcaption{font-size:15px;color:#415a56;margin-top:10px}
.figgrid{display:grid;grid-template-columns:auto 1fr;gap:16px;align-items:baseline}.figure-no{font-size:22px;color:var(--brass);white-space:nowrap;font-style:italic}
details{margin-top:18px;padding:13px 17px;border:1px solid var(--rule);border-radius:8px;background:#eff0e5}
summary{cursor:pointer;font-size:15px;font-weight:650;color:var(--green)}
details p,details ul{font-size:15px;margin:12px 0 4px;max-width:94ch}
.triptych,.pair,.lab,.footerlinks{display:grid;gap:22px;grid-template-columns:repeat(3,minmax(0,1fr))}
.pair{grid-template-columns:1fr 1fr}.triptych{margin-top:24px}
.triptych img,.pair img{border-radius:9px;aspect-ratio:940/600}
.call{margin-top:22px;font-size:16px;border-left:3px solid #c38140;padding:4px 16px;max-width:92ch}
.lab{grid-template-columns:1.45fr 1fr;align-items:stretch;gap:0;border-radius:12px;overflow:hidden;background:var(--night);color:var(--white);margin:22px 0 10px}
canvas{display:block;background:#f1e2ba;width:100%;height:100%;position:absolute;inset:0}
#map{position:relative;min-height:412px}
.controls{padding:clamp(19px,2.7vw,36px);display:flex;gap:12px;flex-direction:column;justify-content:center}.controls p{margin:0}.controls label{font-size:14px;color:#d5e6dc;display:block}
.controls select{width:100%;margin-top:5px}.controls small{color:var(--gold)}.keys{gap:9px;justify-content:start}
.keys button{flex:1;font-size:14px;padding:10px 6px}.keys button[aria-pressed=true]{border:1px solid #71bdab;background:#155349}.keys button[aria-pressed=false]{background:#6b331f;border:1px solid #ffc17c;color:#ffead8}
.reading{font-size:47px;color:var(--gold);font-variant-numeric:tabular-nums}#directions{font-size:14px;color:#d5e6dc;min-height:43px}
#travel{accent-color:#ecb65f;width:100%}.controls a{color:#ffe1a5}
.matrix{display:grid;grid-template-columns:1fr 1.1fr 1.15fr;column-gap:25px}
.matrix>div{display:grid;grid-column:1/-1;grid-template-columns:subgrid;border-bottom:1px solid var(--rule);padding:18px 0;align-items:start}
.matrix p{margin:0;font-size:15px}.matrix h3{font-size:23px;margin:0 0 6px}
.matrix .top{border-bottom:2px solid var(--ink);padding-bottom:10px}
.matrix .top small{color:var(--quiet)}
.matrix .pill{letter-spacing:.65px;font-size:10px}
.matrix .high{color:var(--green)}
.closing{display:grid;grid-template-columns:1.1fr 1fr;gap:38px;align-items:center}.closing img{border-radius:9px}
.cta{display:inline-block;background:var(--green);color:white;text-decoration:none;font-weight:600;padding:10px 16px;border-radius:7px;margin-top:5px}
footer{background:var(--night);color:var(--white)}footer .bound{padding:26px 0}
code{font:14px/1.5 Consolas,monospace;overflow-wrap:anywhere}
@media(max-width:850px){
.lab,.closing{grid-template-columns:1fr}.closing{gap:18px}#map{min-height:0;height:clamp(330px,76vw,520px)}
header .bound{gap:10px}nav{font-size:13px;gap:8px 14px}.triptych{gap:11px}.matrix{column-gap:15px}.controls{gap:10px}
}
@media(max-width:650px){
main,.bound{width:92%}.intro{padding:24px 0 18px}section{padding:30px 0}
header .bound{padding:10px 0}.brand{font-size:23px}nav{width:100%;justify-content:space-between;gap:5px}
.switch{width:100%;flex-wrap:nowrap}.switch button{flex:1;font-size:13px;white-space:nowrap;padding:9px 2px}
.line{gap:6px}.info{font-size:12px}.badge{font-size:11px;padding:4px 7px;top:7px;left:7px}.badge.right{right:7px}
#seam span{width:32px;height:32px;font-size:20px}.figgrid{display:block}.figure-no{display:block;font-size:18px;margin-bottom:3px}
.triptych,.pair{grid-template-columns:1fr}.triptych figure{display:grid;grid-template-columns:52% 1fr;gap:12px;align-items:center}.triptych figcaption{margin:0;font-size:14px}
.matrix,.matrix>div{display:block}.matrix .top{display:none}.matrix p{margin-top:10px}.matrix p:before{content:"Three.js · ";color:var(--quiet);font-weight:700}.matrix p+p:before{content:"Living Maps · ";color:var(--green)}
}
@media print{header nav,.info,.switch,#seam,.controls button,footer{display:none}section{break-inside:avoid}body{font-size:11pt}section{padding:15px 0}.wipe{print-color-adjust:exact}details>*{display:block!important}}
</style>
</head>
<body>
<header><div class="bound"><a class="brand" href="https://projects.prisantlabs.com/ttrpg-living-maps/settlements/"><b aria-hidden="true">✧</b> Living Maps</a><nav><a href="#compare">Compare</a><a href="#routes">Try a route</a><a href="#verdict">Verdict</a><a href="https://projects.prisantlabs.com/ttrpg-living-maps/settlements/">Open studio ↗</a></nav></div></header>
<main>
<div class="intro">
<div class="eyebrow">Engine field notes &nbsp; / &nbsp; Shared settlements &nbsp; · &nbsp; January 2027</div>
<h1>What does Living Maps add to Three.js?</h1>
<p>Three.js draws the world. Living Maps decides where the door belongs, how the street reaches it and what must stay put when you change the building.</p>
</div>
<section id="compare" aria-label="Compare the same camera in two implementations">
<div class="line"><div class="switch" role="group" aria-label="Choose viewpoint"><button data-view="quay" aria-pressed="true">Harbor</button><button data-view="street" aria-pressed="false">On the bridge</button><button data-view="hills" aria-pressed="false">Hill town</button></div><div class="info">Drag the divider or focus it and use ← →</div></div>
<figure>
<div id="wipe" class="wipe">
<img id="after" alt="Released Living Maps renderer"><img id="before" alt="Plain Three.js reference implementation">
<div id="seam"><span aria-hidden="true">↔</span></div>
<div class="badge" id="leftLabel">Plain Three.js</div><div class="badge right" id="rightLabel">Living Maps</div>
<input id="split" type="range" min="0" max="100" value="45" aria-label="Percentage of the plain Three.js scene visible">
</div>
<figcaption class="figgrid" aria-live="polite"><span class="figure-no" id="fig"></span><span id="explain"></span></figcaption>
</figure>
<details><summary>How fair is the comparison?</summary>
<p>Both sides use Three.js 0.188.0, the same survey, camera, fog, lights, WebGL renderer, shadows and tone mapping. The paired images are 1,600 × 750 browser captures. We disabled the optional finishing pass on the right. The divider reveals stored images and needs no live WebGL context.</p>
<p>The left side is a small example written for this test. It builds terrain, sloped roads, bridges, water, windows, doors and pitched roofs with standard meshes. It borrows the camera and light settings to keep the view aligned. Its doors are painted panels. The scene on the right generates real openings, architectural details, ground cover, sky and materials from the released settlement code.</p>
<p>A Three.js developer could implement every effect here. The split shows what Living Maps has already implemented for a mapmaker. It cannot establish a performance advantage, a limit on Three.js quality or the cost of writing equivalent software.</p>
<p><a href="https://github.com/prisant-labs/ttrpg-living-maps/blob/main/docs/three-comparison/plain.mjs">Reference scene</a> · <a href="https://github.com/prisant-labs/ttrpg-living-maps/blob/main/docs/three-comparison/capture.mjs">Paired capture setup</a> · <a href="@@SRC@@scene.mjs">Released scene</a> · <a href="https://threejs.org/manual/pages/creating-a-scene.html">Three.js scene guide</a></p>
</details></section>
<section id="routes">
<small>01 &nbsp; / &nbsp; The strongest contribution</small>
<h2>Close a bridge. Keep the map honest.</h2>
<p>A bridge mesh gives you something to see. A crossing in a street network also answers a question. Can a traveler still reach the mill? Try closing Low, then High. With both closed, choose the forge.</p>
<div class="lab"><div id="map"><canvas id="plan" role="img" aria-label="Ashbell Vale with two bridges and a measured route from the west gate"></canvas></div>
<div class="controls"><small>Live calculation &nbsp; / &nbsp; Ashbell Vale</small>
<label>Destination from West Gate<select id="target"><option value="mill">Mill</option><option value="forge">Forge</option><option value="hall">Guild hall</option><option value="grove">Grove</option></select></label>
<div class="keys"><button id="low" aria-pressed="true">Low · Open</button><button id="high" aria-pressed="true">High · Open</button></div>
<div aria-live="polite"><div class="reading" id="metres"></div><p id="directions"></p></div>
<label>Move the gold marker <output id="position"></output><input type="range" min="0" max="1000" value="0" id="travel" aria-label="Travel along the route"></label>
</div></div>
<p class="info" style="margin-top:10px">This example runs the release’s <a href="@@SRC@@model.mjs">route solver</a>, <a href="@@SRC@@chart.mjs">map drawing</a> and <a href="@@SRC@@walk.mjs">distance sampler</a> in your browser. The street data stays intact. Reopening a bridge restores the option to use it.</p>
<p class="call"><strong>Why it matters.</strong> The same distance drives the <a href="https://projects.prisantlabs.com/ttrpg-living-maps/settlements/?world=vesperreach&amp;view=walk">3D camera</a> in the studio. On the port walk, 12 m of horizontal travel and a 9 m drop make a 15 m stair segment. The horizontal route measures 80 m. The visitor travels 83 m. Sampling the same segment in both views keeps the marker aligned with the walker.</p>
</section>
<section>
<small>02 &nbsp; / &nbsp; Architecture</small>
<h2>One guild hall, three rooflines.</h2>
<p>These captures change one field, <code>culture</code>. Each version keeps the same 22 × 18 m lot, verdigris roof material, two entrances, floor levels and camera. Watch the ridge and windows.</p>
<div class="triptych">
<figure><img id="elven" alt="High hipped roof with swept eaves"><figcaption><b>Elven</b><br>Raised corners and a high ridge.</figcaption></figure>
<figure><img id="dwarven" alt="Broad layered stone parapets"><figcaption><b>Dwarven</b><br>Stepped courses and a low crown.</figcaption></figure>
<figure><img id="gnomish" alt="Curved roof over the same walls"><figcaption><b>Gnomish</b><br>A barrel roof with rounded ends.</figcaption></figure>
</div>
<p class="call"><strong>Where the work is.</strong> Three.js accepts vertices and materials. The <a href="@@SRC@@scene-city.mjs">building rules</a> choose the profile and cut openings at surveyed doors. The <a href="@@SRC@@scene-mesh.mjs">mesh builder</a> combines the pieces into geometry. An artist still has to design each family. The editor does not invent architectural history.</p>
</section>
<section>
<small>03 &nbsp; / &nbsp; A controlled lighting comparison</small>
<h2>What the glow switch actually changes.</h2>
<p>At dusk inside The Last Glass, look at the lamps, the ceiling and the far horizon. Here the scene, lights and camera are identical. Only the finishing pass changes.</p>
<div class="pair">
<figure><img id="night" alt="Dusk view toward the quay with dark wood and small bright lamps"><figcaption><b>Glow off.</b> The complete Living Maps scene under direct lighting and tone mapping.</figcaption></figure>
<figure><img id="nightGlow" alt="The same view with softened lamp edges and lifted shadows"><figcaption><b>Glow on.</b> Filtered bright areas, softened edges and cooler shadows.</figcaption></figure>
</div>
<p class="call"><strong>Assessment.</strong> <a href="https://threejs.org/manual/pages/post-processing.html">Three.js supports post-processing</a>. Living Maps ships a <a href="@@SRC@@finish.mjs">particular filter and color treatment</a>. Its value is a repeatable art direction and a lighter path on narrow screens. The underlying technique is well established.</p>
</section>
<section id="verdict">
<small>04 &nbsp; / &nbsp; Engineering assessment</small>
<h2>What is genuinely distinctive?</h2>
<p>The strongest case is the relationship between the systems. Closing a bridge, changing a roof or importing a different town gives the map, model and walking camera the same facts to work from.</p>
<details><summary>What would I have to build myself in plain Three.js?</summary>
<p>Start with the guild hall. A Three.js program can replace a green roof mesh with a stepped one. To keep the map playable, the program also needs to know which lot owns the roof, where the doors connect, how the plan marks the change and how an old save should behave.</p>
<p>In the settlement engine this edit is <code>edit(world, 'guild', {culture: 'dwarven'})</code>. It validates the map, checks the building lock and returns a new survey. The studio redraws the plan and rebuilds the scene from the edited copy. The previous copy stays available for undo. The release tests repeat that check for all three styles on three buildings.</p>
<p><strong>When plain Three.js is enough.</strong> For a single art-directed exterior with no editing or travel, the extra survey rules may get in the way. The payoff grows when several places need consistent navigation, edits and saves. The current renderer still favors rectangular sites, authored roads and guided movement.</p>
</details>
<div class="matrix">
<div class="top"><small>Capability &amp; judgment</small><small>What Three.js supplies</small><small>What Living Maps supplies</small></div>
<div><div><h3>Map consistency</h3><span class="pill high">Strongest distinction</span></div><p>Scene objects, transforms and camera projection. The application chooses what those objects mean.</p><p>One validated survey supplies the illustrated Canvas plan, the spatial scene, doorway anchors and route positions. Edits produce a checked copy.</p></div>
<div><div><h3>Architecture</h3><span class="pill high">Reusable design work</span></div><p><a href="https://threejs.org/docs/pages/BufferGeometry.html">Geometry buffers</a>, meshes and physical material models.</p><p>Rules for site-specific facades, roof families, wall openings, room fittings and shared measurements across representations.</p></div>
<div><div><h3>Movement</h3><span class="pill">Established math, applied</span></div><p>Camera transforms and <a href="https://threejs.org/docs/pages/Raycaster">ray intersections</a>. A ray alone cannot decide whether a bridge is open.</p><p>Shortest paths over sloped links, temporary closures and a shared position sampler. Tests cast eye-height rays along actual roads. Guided movement still has limits.</p></div>
<div><div><h3>Rendering</h3><span class="pill">Project-specific craft</span></div><p>WebGL drawing, lights, shadow maps, shaders, rendering targets and a rich library of effects.</p><p>Sky, material choices, geometry batching and finishing settings tuned for miniature settlements. No new rendering algorithm is claimed.</p></div>
<div><div><h3>Editing &amp; reuse</h3><span class="pill high">Product engineering</span></div><p>Scene serialization and loaders. The developer defines which edits a map permits.</p><p>Protected sites, reversible changes, load refusal, a versioned file format and a <a href="@@SRC@@district.mjs">one-way district adapter</a> that reports losses.</p></div>
<div><div><h3>Portability</h3><span class="pill">Mixed</span></div><p>Browser graphics and a JavaScript object model.</p><p>Survey data, routing and validation can be reused independently of Three.js. A Unity or Unreal port would still need new rendering, input and material integrations.</p></div>
</div>
</section>
<section>
<div class="closing"><div><small>05 &nbsp; / &nbsp; Evidence of reuse</small><h2>A town the viewer had never seen.</h2>
<p>After the team froze the viewer, another author supplied Trindle Chalk as a data file. The same build opened its 19 lots and followed a 102.1 m route to the Skyloom without a renderer change. The author corrected a building’s placement in the survey during preparation.</p>
<p>That demonstrates transfer across a fourth authored layout. It leaves automatic town planning, free movement, full-body clearance and arbitrary campaign upgrades unproven.</p>
<a class="cta" href="https://projects.prisantlabs.com/ttrpg-living-maps/settlements/guide.html#fourth">Try the fourth survey ↗</a></div>
<figure><img id="independent" alt="A diagonal loop and buildings in Trindle Chalk"><figcaption>Trindle Chalk · same settlement renderer, different street layout</figcaption></figure></div>
<details><summary>Scope, source code and ways to challenge this assessment</summary>
<p>This evaluates the <a href="https://github.com/prisant-labs/ttrpg-living-maps/commit/cd5707ee19458df96d8b6c09a9d6bd622f049c47">January 1 shared settlements release</a>. It excludes private experiments. Everything on this page works offline except links to other sites. Browser captures use a software WebGL device. No frame-rate or memory advantage was measured.</p>
<p>Try the same edit on a different lot, supply a route that crosses a wall, or feed the editor an incompatible save. Inspect the <a href="@@TEST@@settlement-scene.test.mjs">eye-height geometry tests</a>, <a href="@@TEST@@settlement-view.test.mjs">three-family edit checks</a> and <a href="@@TEST@@settlements.test.mjs">route and file tests</a>. A scripted check cannot tell us whether a visitor can navigate unaided.</p>
<p>The judgments here compare the work in this release with the tools supplied by Three.js. They do not establish uniqueness across other map products, patentability or exclusive ownership of any technique.</p>
</details></section>
</main><footer><div class="bound"><a href="https://projects.prisantlabs.com/ttrpg-living-maps/settlements/atlas.html">Settlement atlas ↗</a><a href="https://projects.prisantlabs.com/ttrpg-living-maps/handbook/">Illustrated handbook ↗</a><a href="https://github.com/prisant-labs/ttrpg-living-maps/blob/main/docs/three-comparison/README.md">Reproduce this comparison ↗</a><a href="#compare">Back to top ↑</a></div></footer>
<script>/*script*/</script></body></html>
