"""Repeat the study in a browser without network access or a display."""
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1] / '_output'
out = root / 'study-check'
out.mkdir(exist_ok=True)
url = (root / 'study/index.html').as_uri()

def exercise(p):
    failures = []
    p.on('pageerror', lambda e: failures.append(str(e)))
    p.on('console', lambda m: failures.append(m.text[:240]) if m.type == 'error' else None)
    p.on('request', lambda r: failures.append(r.url[:180]) if r.url.startswith('http') else None)
    p.goto(url, timeout=60000)
    q = p.locator
    def snap(name, selector='#space'):
        el = q(selector)
        el.wait_for(state='visible')
        p.wait_for_function("document.querySelector('#stats').textContent.length>0")
        p.wait_for_function("""selector=>{
          const c=document.querySelector(selector)
          return c.width>300 && c.height>190 && !c.hidden
        }""", arg=selector)
        image = el.screenshot(path=out/(name+'.png'), timeout=45000)
        assert len(image)>3500, name
        assert not failures, failures
        return image
    assert q('#town option').count() >= 4
    for idx in range(q('#town option').count()):
        q('#town').select_option(index=idx)
        snap('walk-'+str(idx))
    q('#town').select_option(index=0)
    q('#air').click()
    snap('orbit')
    q('#plan').click()
    snap('chart','#drawing')
    q('#walk').click()
    q('#profile').select_option('miniature')
    a = snap('miniature')
    q('#profile').select_option('full')
    b = snap('full')
    q('#craft summary').click()
    q('#form').select_option('high')
    p.wait_for_function("document.querySelector('#material').textContent.startsWith('Fitted')")
    q('#prop').select_option('scan')
    p.wait_for_function("document.querySelector('#material').textContent.startsWith('Fitted')")
    q('#approach').click()
    snap('workshop')
    q('#craft summary').click()
    q('#atlas').click()
    assert q('#plate svg').is_visible()
    q('#sheets form button').click()
    q('#control').click()
    q('#season').select_option('flood')
    p.wait_for_function("document.querySelector('#conditions').textContent.includes('closed')")
    q('#plan').click()
    snap('flood','#drawing')
    q('#season').select_option('')
    q('#craft summary').click()
    q('#walk').click()
    assert q('#form').input_value()==''
    q('#profile').select_option('illustrated')
    ink = snap('illustrated')
    q('#profile').select_option('painted')
    paint = snap('painted')
    assert len({a, b, ink, paint}) == 4
    q('#profile').select_option('full')
    q('#dusk').click()
    q('#sky').select_option('rain')
    snap('rain')
    q('#sky').select_option('clear')
    q('#roam').click()
    for key in ['illustrated','painted','full']:
        q('#profile').select_option(key)
        snap('roam-'+key)
        assert q('#pad').is_visible()
    p.keyboard.press('e')
    q('#walk').click()
    q('#profile').select_option('lite')
    p.set_viewport_size(dict(width=390,height=780))
    snap('portrait')
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
    q('#help').click()
    before = q('#name').text_content()
    q('#file').set_input_files(dict(name='later.json',mimeType='application/json',buffer=b'{"version":99}'))
    p.wait_for_function("document.querySelector('#result').textContent.includes('Unsupported')")
    assert q('#name').text_content()==before
    q('#file').set_input_files(str(root/'settlements/ashbell.json'))
    p.wait_for_function("!document.querySelector('dialog').open")
    assert q('#name').text_content()=='Ashbell Vale'
    p.add_init_script("""const get=HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext=function(key,...args){
        return key.startsWith('webgl')?null:get.call(this,key,...args)
      }""")
    p.reload()
    q('#drawing').wait_for(state='visible')
    q('#drawing').screenshot(path=out/'fallback.png')
    assert q('#plan').get_attribute('aria-pressed')=='true'
    assert not failures, failures
    print('Study surveys, plan, orbit, profiles, weather, movement, narrow controls, import and WebGL fallback passed.')

with sync_playwright() as pw:
    browser=pw.chromium.launch(args=['--enable-unsafe-swiftshader'])
    try:
        exercise(browser.new_page(viewport=dict(width=914,height=660),offline=True))
    finally:
        browser.close()
