"""From the checkout root, run after node docs/three-comparison/build.mjs prepare."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json
out=Path('_output/comparison')
with sync_playwright() as pw:
    browser=pw.chromium.launch(args=['--enable-unsafe-swiftshader'])
    try:
        page=browser.new_page(offline=True)
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('console',lambda m:errors.append(m.text[:200]) if m.type=='error' else None)
        page.goto((out/'capture.html').resolve().as_uri(),timeout=120000)
        assert not errors, errors
        frames=page.evaluate('window.framesReady')
        assert len(frames)==11 and all(len(v)>10000 for v in frames.values())
        (out/'frames.json').write_text(json.dumps(frames),encoding='utf8')
        (out/'evidence.json').write_text(json.dumps(page.evaluate('window.evidence'),indent=2),encoding='utf8')
        page.set_content('<style>body{margin:0;display:grid;grid-template-columns:repeat(2,1fr)}img{width:100%}</style>'+''.join('<img src="'+v+'">' for v in frames.values()))
        page.set_viewport_size({'width':820,'height':530})
        page.evaluate('Promise.all([...document.images].map(i=>i.decode()))')
        page.screenshot(path=out/'sheet.jpg',full_page=True)
    finally:
        browser.close()
