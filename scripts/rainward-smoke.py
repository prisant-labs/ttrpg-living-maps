"""Offline acceptance for both builds. Run from the source root after npm run check."""
from pathlib import Path
import json
from playwright.sync_api import sync_playwright

base=Path('_output/rainward').resolve()
def tour(b,url,short=False):
    errors=[]
    p=b.new_page(offline=True, reduced_motion='reduce',viewport={'width':390,'height':844})
    p.set_default_timeout(12000)
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('request',lambda r:errors.append(r.url) if r.url.startswith(('http:','https:')) else None)
    try:
        p.goto(url)
        assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")
        assert p.is_visible('#rich') != short
        if p.is_visible('#walk'):
            p.select_option('#courses','31')
            assert 'stones' in p.inner_text('#blocks')
            p.select_option('#courses','81')
            p.click('#leaf')
            p.wait_for_function("leaf.innerText.startsWith('Open')")
            assert p.is_disabled('#cross')
            p.click('#leaf')
            p.wait_for_function("!cross.disabled")
            p.click('#cross')
            p.wait_for_function("cross.innerText.includes('outside')")
            p.locator('#look').press('Home')
            assert 'Left window' in p.inner_text('#sightline')
            p.locator('#look').press('End')
            assert 'Right window' in p.inner_text('#sightline')
            p.click('#center')
            p.locator('#climb').press('End')
            assert 'Landing' in p.inner_text('#state') and p.is_disabled('#cross')
            p.click('#down')
            p.click('#cross')
            p.wait_for_function("cross.innerText.includes('inside')")
        p.click('#country')
        assert p.is_disabled('#mile')
        p.check('#flood')
        assert 'low' in p.inner_text('#journey') and not p.is_disabled('#mile')
        p.locator('#mile').press('End')
        assert p.inner_text('#mileText').split(' / ')[0]!='0.0'
        endpoint=p.inner_text('#mileText')
        image='atlasPlan.toDataURL()'
        original=p.evaluate(image)
        p.check('#profiles')
        assert p.evaluate(image)!=original
        p.uncheck('#profiles')
        assert p.evaluate(image)==original
        p.check('#flow')
        assert p.is_disabled('#runFlow')
        p.locator('#seekFlow').press('End')
        assert 'Downstream' in p.inner_text('#waterNote') and p.evaluate(image)!=original
        p.check('#dam')
        assert 'Stopped at marker' in p.inner_text('#waterNote')
        p.uncheck('#flow')
        assert p.evaluate(image)==original
        p.check('#collect')
        assert '118.8 L stored' in p.inner_text('#budget')
        p.check('#alternate')
        p.locator('#eventSize').press('End')
        assert '200.0 L stored' in p.inner_text('#budget')
        p.check('#bypass')
        assert '· 0.0 L stored' in p.inner_text('#budget')
        p.uncheck('#collect')
        assert p.evaluate(image)==original and p.inner_text('#mileText')==endpoint
        p.select_option('#roof','clay')
        assert 'revision 2' in p.inner_text('#revision') and p.evaluate(image)!=original
        p.click('#undoRoof')
        assert p.evaluate(image)==original and p.is_disabled('#undoRoof')
        p.check('#storm')
        middle=p.evaluate(image)
        p.locator('#front').press('Home')
        west=p.evaluate(image)
        assert west!=middle and p.inner_text('#clock').startswith('0.0')
        p.locator('#front').press('End')
        assert p.evaluate(image)!=middle and p.inner_text('#clock').startswith('30.0')
        assert p.inner_text('#mileText')==endpoint
        p.locator('#front').press('Home')
        assert p.evaluate(image)==west
        p.uncheck('#storm')
        p.select_option('#season','winter')
        winter=p.evaluate(image)
        p.check('#contour')
        engraved=p.evaluate(image)
        assert engraved!=winter
        p.click('#boot')
        boots=p.evaluate(image)
        assert '1 pass ·' in p.inner_text('#tracks') and boots!=engraved
        p.click('#cut')
        assert p.evaluate(image)!=boots
        p.click('#erase')
        assert p.evaluate(image)==boots
        p.click('#erase')
        assert p.is_disabled('#erase') and p.evaluate(image)==engraved
        p.uncheck('#contour')
        assert p.evaluate(image)==winter
        p.select_option('#world',index=1)
        assert not p.is_visible('#flow') and not p.is_checked('#collect')
        p.check('#collect')
        assert '39.6 L stored' in p.inner_text('#budget')
        assert not p.is_visible('#storm')
        assert p.is_disabled('#flood') and 'Dry survey' in p.inner_text('#journey')
        p.click('#send')
        assert p.inner_text('#status')=='Still'
        p.keyboard.press('Escape')
        assert p.inner_text('#status')=='Black'
        if p.evaluate("!document.getElementById('walk').getContext('webgl2')"):
            assert p.is_visible('#atlasPlan')
        else:
            p.click('#entrance')
            p.click('#block')
            with p.expect_popup() as fresh:
                p.click('#atlas')
            pane=fresh.value
            assert 'No open guided route' in pane.inner_text('body')
            assert pane.evaluate('!window.opener')
            pane.close()
        assert not errors,errors
        return dict(file=url.split('/')[-1],errors=errors)
    finally:
        p.close()

if __name__=='__main__':
    with sync_playwright() as pw:
        for args in [['--use-angle=swiftshader','--enable-unsafe-swiftshader'],['--disable-webgl']]:
            b=pw.chromium.launch(args=args)
            try:
                for file in ['index.html','lite.html']:
                    print(json.dumps(tour(b,(base/file).as_uri(),file=='lite.html')))
            finally:
                b.close()
