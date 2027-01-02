from pathlib import Path
from playwright.sync_api import sync_playwright
import sys
out=Path('_output/comparison')
site=sys.argv[1] if len(sys.argv)>1 else Path('docs/three-comparison.html').resolve().as_uri()
local=site.startswith('file:')
errors=[]
with sync_playwright() as pw:
    out.mkdir(parents=True,exist_ok=True)
    browser=pw.chromium.launch()
    try:
        p=browser.new_page(offline=local,viewport={'width':1410,'height':940},device_scale_factor=.68)
        p.set_default_timeout(7500)
        p.on('pageerror',lambda e:errors.append(str(e)[:160]))
        p.on('request',lambda r:errors.append(r.url[:110]) if local and r.url.startswith('http') else None)
        p.goto(site)
        p.evaluate("Promise.all([...document.images].map(i=>i.decode()))")
        q=p.locator
        assert not errors,errors
        assert q('img').count()==8
        for w in (1410,390,768,1024):
            p.set_viewport_size({'width':w,'height':940})
            p.wait_for_timeout(110)
            assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'), w
            if w in (1410,390):p.screenshot(path=out/('page'+str(w)+'.jpg'),quality=89)
        for name in ['street','hills','quay']:
            q('[data-view="'+name+'"]').click()
            p.evaluate("Promise.all([...document.images].map(i=>i.decode()))")
            assert q('#before').get_attribute('src')!=q('#after').get_attribute('src')
            for val in (0,50,100):
                q('#split').fill(str(val))
                assert q('#wipe').evaluate("el=>el.style.getPropertyValue('--cut')")==str(val)+'%'
        q('#split').focus()
        p.keyboard.press('ArrowLeft')
        assert q('#split').input_value()=='99'
        assert q('#metres').inner_text()=='366.2 m'
        q('#low').click()
        assert q('#metres').inner_text()=='437.2 m'
        q('#travel').fill('500')
        assert '218.6' in q('#position').inner_text()
        q('#routes').evaluate('el=>el.scrollIntoView()')
        p.screenshot(path=out/'route.jpg',quality=90)
        q('#high').click()
        assert q('#metres').inner_text()=='No route' and q('#travel').is_disabled()
        q('#target').select_option('forge')
        assert q('#travel').is_enabled()
        for a,b in [(False,False),(False,True),(True,True),(True,False)]:
            for id,val in [('low',a),('high',b)]:
                if (q('#'+id).get_attribute('aria-pressed')=='true')!=val:q('#'+id).click()
            for name in ['forge','grove','mill','hall']:
                q('#target').select_option(name)
                off=not a and not b and name in ['mill','hall']
                assert q('#travel').is_disabled()==off
                if not off:
                    q('#travel').fill('1000')
                    assert q('#metres').inner_text() in q('#position').inner_text()
        assert not errors,errors
        print('PASS', 'offline' if local else 'live', '4 widths, 3 pairs, 16 journey states, keyboard, all images')
    finally:browser.close()
