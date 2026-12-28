"""Compare a running Nightfall browser build to the published Saltwake frames."""

import argparse
import base64
import hashlib
import json
from pathlib import Path

from playwright.sync_api import sync_playwright


WALK = "https://projects.prisantlabs.com/ttrpg-living-maps/labs/nightfall/walk.html"
CAPTURE = """([t, chart]) => {
    const desk = window.premiere
    desk.seek(t, chart)
    const s = desk.state
    if (s.t !== t || s.map !== chart || !s.legal || !s.unchanged || s.playing || s.lite)
        throw Error('Unexpected walk state at ' + t)
    const canvas = document.createElement('canvas')
    canvas.width = 1280
    canvas.height = 720
    canvas.getContext('2d').drawImage(document.querySelector('#view'), 0, 0, 1280, 720)
    const f = s.frame
    return {
        camera: {...f.pose, lens: f.lens}, hour: f.hour,
        star: f.q.cargo, gateOpen: f.ready,
        jpeg: canvas.toDataURL('image/jpeg', 0.96).split(',')[1]
    }
}"""


def compare(page, url, output):
    frames = json.loads(Path(__file__).with_name("frames.json").read_text(encoding="utf8"))
    response = page.goto(url)
    if response is None or not response.ok:
        raise RuntimeError(f"Could not open {url}")
    page.wait_for_function("!!window.premiere")
    page.evaluate("document.fonts.ready")
    differences = []
    for index, expected in enumerate(frames):
        for kind in ("view", "chart"):
            actual = page.evaluate(CAPTURE, [expected["seconds"], kind == "chart"])
            name = f"{index}-{kind}.jpg"
            image = base64.b64decode(actual["jpeg"])
            if output:
                (output / name).write_bytes(image)
            fields = [key for key in ("star", "gateOpen") if expected[key] != actual[key]]
            if abs(actual["hour"] - expected["hour"]) > 0.000001:
                fields.append("hour")
            for key, value in expected["camera"].items():
                if abs(actual["camera"][key] - value) > 0.000001:
                    fields.append(key)
            if hashlib.sha256(image).hexdigest() != expected["sha256"][kind]:
                fields.append("image")
            if fields:
                differences.append(f"{name} ({expected['name']}) differs in {', '.join(fields)}")
    print(f"{len(frames)} pairs checked. {len(differences)} frames differ.")
    for difference in differences:
        print(difference)
    return bool(differences)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url", default=WALK, help="Nightfall walk URL, full graphics")
    parser.add_argument("--output", type=Path, help="Fresh directory for the captured JPEGs")
    args = parser.parse_args()
    if args.output:
        args.output.mkdir(parents=True, exist_ok=False)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=["--enable-gpu"])
        try:
            print(f"Chromium {browser.version}")
            page = browser.new_page(viewport={"width": 1360, "height": 886}, device_scale_factor=1)
            return int(compare(page, args.url, args.output))
        finally:
            browser.close()


if __name__ == "__main__":
    raise SystemExit(main())
