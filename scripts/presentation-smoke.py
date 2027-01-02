"""Exercise two independent audience windows without network or campaign fixtures."""
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
bundle = root / '_output/presentation/presentation.js'
with sync_playwright() as pw:
    browser = pw.chromium.launch()
    try:
        for profile, width, reduce in [('river', 1220, False), ('inn', 390, True)]:
            page = browser.new_page(offline=True, viewport={'width':width, 'height':800},
                                    reduced_motion='reduce' if reduce else 'no-preference')
            errors = []
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.set_content('<canvas width="330" height="200"></canvas>')
            page.add_script_tag(path=bundle)
            page.evaluate("""async profile=>{
              const paper=document.querySelector('canvas'),c=paper.getContext('2d')
              c.fillStyle='#f2c273'
              c.fillRect(0,0,330,200)
              c.fillStyle='#41736c'
              if(profile==='river')c.fillRect(0,60,330,60)
              else c.fillRect(20,20,65,55)
              LivingMaps.start()
              window.kit=LivingMaps.mount({map:{id:profile,version:LivingMaps.edition,profile,
                features:['player-window','staged-reveal','ink','blackout','ambient','pause','guided-motion'],
                view:'scene',sheets:[{key:'paper',title:'Keeper'}]},
                surface:()=>paper,art:{paper:paper.toDataURL()}})
            }""",profile)
            page.set_default_timeout(6000)
            assert page.evaluate('kit.motion.state.playing') != reduce
            if reduce:
                page.locator('#motion').click()
                page.locator('#motion-toggle').click()
                page.locator('#done').click()
            page.wait_for_function('kit.motion.state.frames>2')
            page.locator('#present').click()
            with page.expect_popup() as opened:
                page.locator('#audience').click()
            screen = opened.value
            black = """c=>c.getContext("2d").getImageData(165,100,1,1).data[0]===0"""
            assert screen.locator('canvas').evaluate(black)
            page.locator('#cueNote').fill('This is private')
            page.locator('#dmArt').click()
            assert screen.locator('canvas').evaluate(black)
            page.locator('#sendFrame').click()
            assert not screen.locator('canvas').evaluate(black)
            assert 'This is private' not in screen.content() and 'Keeper' not in screen.content()
            page.locator('#blackout').click()
            assert screen.locator('canvas').evaluate(black)
            page.locator('#endShow').click()
            assert not errors, errors
            page.context.close()
            print(profile, 'movement, staged disclosure and blackout passed')
    finally:
        browser.close()
