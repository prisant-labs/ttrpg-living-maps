"""Offline Chromium exercise of both editions after npm run check."""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
url = (root / "_output/ravine/index.html").as_uri()
out = root / "_output/viewer-check"
out.mkdir(exist_ok=True)
errors = []


def capture(page, name, selector):
    canvas = page.locator(selector)
    assert canvas.is_visible(), name
    page.evaluate("document.fonts.ready")
    # Sample the actual canvas immediately after a draw, including WebGL's
    # transient drawing buffer. A visible blank rectangle must fail this check.
    colors = canvas.evaluate("""element => {
        const probe = document.createElement('canvas')
        probe.width = 64
        probe.height = 40
        const ctx = probe.getContext('2d')
        ravine.render()
        ctx.drawImage(element,0,0,64,40)
        return new Set(new Uint32Array(ctx.getImageData(0,0,64,40).data.buffer)).size
    }""")
    assert colors > 12, (name, colors)
    page.screenshot(path=out / (name + ".jpg"), quality=90)
    print(name, colors, "sampled colors", flush=True)


def exercise(page):
    page.goto(url + "?wave=13&view=plan")
    page.wait_for_function("window.ravine && ravine.state.mode === 'plan'")
    capture(page, "street-plan", "#paper")
    page.click('[data-mode="high"]')
    page.wait_for_function("ravine.state.mode === 'high' && ravine.state.metrics")
    capture(page, "overhead", "#world")
    page.click("#wayfinding summary")
    page.select_option("#trail", "rooms.shop")
    page.click("#go")
    page.click("#wayfinding summary")
    assert page.evaluate("ravine.state.mode === 'walk' && ravine.state.legal")
    capture(page, "door", "#world")
    # The engine samples each straight leg every 0.15 feet. Draw once per turn.
    rise = page.evaluate("""() => {
      const route = ravine.survey.rooms.routes.shop
      const start = ravine.state.pose
      if (start.x !== route[0][0] || start.z !== route[0][1]) throw Error('Wrong starting street')
      for (const [x,z] of route.slice(1)) {
        const from = ravine.state.pose
        ravine.move(x-from.x,z-from.z)
        const p = ravine.state.pose
        if (!ravine.state.legal || Math.hypot(x-p.x,z-p.z)>.001) throw Error('Blocked route')
      }
      return ravine.state.pose.y-start.y
    }""")
    assert abs(rise-10) < 0.001, rise
    capture(page, "upper-landing", "#world")
    page.goto(url + "?wave=13&view=bench&lock=1")
    probe = "ravine.inspect(-9,3.08,16.5).sun"
    pose = page.evaluate("ravine.state.pose")
    assert page.evaluate(probe)
    capture(page, "sun", "#world")
    page.click('[data-awning="1"]')
    page.click("#apply")
    assert not page.evaluate(probe) and pose == page.evaluate("ravine.state.pose")
    capture(page, "shade", "#world")
    with page.expect_download() as saved:
        page.click("#save")
    saved.value.save_as(out / "awning.json")
    page.click("#undo")
    assert page.evaluate(probe)
    page.reload()
    page.set_input_files("#file", out / "awning.json")
    page.wait_for_function("ravine.survey.cfg.awning")
    page.click("[data-jump=bench]")
    assert not page.evaluate(probe) and pose == page.evaluate("ravine.state.pose")
    before = page.evaluate("ravine.survey")
    invalid = json.loads((out / "awning.json").read_text(encoding="utf-8"))
    invalid["survey"]["rooms"]["sample"]["x"] += 1
    page.set_input_files("#file", {"name": "invalid.json", "mimeType": "application/json",
                                   "buffer": json.dumps(invalid).encode()})
    page.wait_for_function("document.querySelector('#message').textContent.includes('Invalid')")
    assert page.evaluate("ravine.survey") == before and page.evaluate("ravine.state.pose") == pose
    page.click("#sunMap")
    assert page.evaluate("ravine.state.mode === 'floor'")
    capture(page, "floor", "#paper")
    page.set_input_files("#file", root / "tests/fixtures/ravine/high-tide.json")
    page.wait_for_function("document.querySelector('#legacy').open")
    old = page.locator("#legacy iframe").element_handle().content_frame()
    old.wait_for_function("window.crossings && crossings.state.legal && crossings.survey.river.water > 0")
    old.click("#recover")
    old.wait_for_function("crossings.survey.river.water === 0 && crossings.state.legal")
    page.click("#back")
    assert page.evaluate("ravine.survey.cfg.awning")
    page.add_init_script("""const context = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function(kind,...args) {
        return kind.includes('webgl') ? null : context.call(this,kind,...args)
      }""")
    page.goto(url + "?wave=13&view=high")
    page.wait_for_function("window.ravine && ravine.state.mode === 'plan'")
    capture(page, "no-webgl", "#paper")
    assert not errors, errors


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=["--enable-unsafe-swiftshader"])
        try:
            # Reduce software rasterization cost without changing the layout.
            page = browser.new_page(viewport={"width": 1240, "height": 820},
                                    device_scale_factor=0.65, reduced_motion="reduce")
            page.set_default_timeout(30000)
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.on("request", lambda r: errors.append(r.url[:120]) if r.url.startswith("http") else None)
            exercise(page)
            print("Walk, lighting edit, save, undo, reopen, old flood and paper fallback passed.")
        finally:
            browser.close()
