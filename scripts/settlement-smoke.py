"""Exercise the shared settlement build in offline Chromium after npm run check."""
import json
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
base = root / '_output/settlements'
out = root / '_output/settlement-check'
out.mkdir(exist_ok=True)
errors = []

def exercise(p):
    q = p.locator
    def capture(name, mode):
        assert q('#'+mode).get_attribute('aria-pressed') == 'true', name
        canvas = '#plan' if mode == 'paper' else '#scene'
        colors = q(canvas).evaluate("""el=>{
          const c=document.createElement('canvas')
          c.width=80;c.height=60
          const ctx=c.getContext('2d')
          ctx.drawImage(el,0,0,80,60)
          return new Set(new Uint32Array(ctx.getImageData(0,0,80,60).data.buffer)).size
        }""")
        assert colors > 25, (name, colors)
        p.screenshot(path=out/(name+'.jpg'),quality=91)
        print(name,colors,flush=True)
    p.goto((base/'index.html').as_uri())
    p.evaluate('document.fonts.ready')
    for town in ('vesperreach','ashbell','hearth'):
        q('#place').select_option(town)
        q('#paper').click()
        capture(town+'-paper','paper')
        if town == 'vesperreach':
            assert q('#length').inner_text() == '83.0 m'
        if town == 'ashbell':
            q('#target').select_option('mill')
            before=q('#length').inner_text()
            q('[value="low"]').click()
            assert q('#length').inner_text() not in [before,'No route']
            capture('detour','paper')
            q('[value="high"]').click()
            assert q('#walk').is_disabled() and q('#length').inner_text()=='No route'
            q('[value="high"]').click()
            q('[value="low"]').click()
            assert q('#length').inner_text()==before
            q('#target').select_option('hall')
        q('#air').click()
        capture(town+'-air','air')
        q('#walk').click()
        q('#distance').fill('530')
        capture(town+'-walk','walk')
        q('#distance').fill('1000')
        q('#turn').click()
        capture(town+'-room','walk')
        if town=='vesperreach':
            q('#dusk').click()
            capture('dusk','walk')
            bright=q('#scene').evaluate('el=>el.toDataURL()')
            q('#grade').click()
            capture('unglowed','walk')
            assert q('#scene').evaluate('el=>el.toDataURL()') != bright
            q('#grade').click()
            q('#dusk').click()
            q('[value="span"]').click()
            assert q('#walk').is_disabled() and q('#scene').is_hidden()
            q('[value="span"]').click()
    q('#place').select_option('ashbell')
    q('#air').click()
    q('#site').select_option('guild')
    q('#locate').click()
    original=q('#culture').input_value()
    q('#culture').select_option('dwarven')
    capture('changed','air')
    with p.expect_download() as d:
        q('#save').click()
    saved=out/'copy.json'
    d.value.save_as(saved)
    q('#undo').click()
    assert q('#culture').input_value()==original
    q('#file').set_input_files(saved)
    p.wait_for_function("document.querySelector('#place').value==='@file'")
    assert q('#culture').input_value()=='dwarven'
    q('#file').set_input_files({'name':'bad.json','mimeType':'application/json','buffer':b'{"version":2}'})
    p.wait_for_function("document.querySelector('#status').textContent.startsWith('File refused')")
    assert q('#culture').input_value()=='dwarven'
    q('#place').select_option('ashbell')
    assert q('#culture').input_value()==original
    q('#place').select_option('@file')
    assert q('#culture').input_value()=='dwarven'
    q('#file').set_input_files(root/'examples/trindle-chalk.json')
    p.wait_for_function("document.querySelector('#summary').textContent.startsWith('19 buildings · 20 route')")
    assert q('#length').inner_text()=='102.1 m'
    q('#walk').click()
    q('#distance').fill('1000')
    q('#turn').click()
    capture('independent','walk')
    q('#air').click()
    if len(sys.argv)>1:
        data=Path(sys.argv[1]).resolve()
        q('#file').set_input_files(data)
        p.wait_for_function("document.querySelector('#summary').textContent.startsWith('35 buildings')")
        assert q('#walk').is_disabled()
        capture('district-air','air')
        q('#paper').click()
        capture('district-plan','paper')
    q('#place').select_option('vesperreach')
    q('#paper').click()
    p.set_viewport_size({'width':390,'height':844})
    assert p.evaluate('document.documentElement.scrollWidth<=390')
    capture('phone','paper')
    q('#air').click()
    capture('phone-air','air')
    bright=q('#scene').evaluate('el=>el.toDataURL()')
    q('#grade').click()
    assert q('#scene').evaluate('el=>el.toDataURL()') != bright
    p.add_init_script("""const context=HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext=function(k,...a){
      return k.startsWith('webgl')?null:context.call(this,k,...a)
    }""")
    p.reload()
    q('#air').click()
    assert q('#scene').is_hidden() and 'unavailable' in q('#status').inner_text()
    assert not errors, errors
    print('Settlement views, rerouting, light, edit, save, restore, rejection, portrait and fallback passed.')

with sync_playwright() as pw:
    browser=pw.chromium.launch(args=['--enable-unsafe-swiftshader'])
    try:
        p=browser.new_page(offline=True,viewport={'width':1340,'height':870},device_scale_factor=.66)
        p.on('console',lambda msg:errors.append(msg.text[:320]) if 'Shader Error' in msg.text else None)
        p.on('pageerror',lambda error:errors.append(str(error)))
        p.on('request',lambda r:errors.append(r.url[:100]) if r.url.startswith('http') else None)
        exercise(p)
    finally:
        browser.close()
