"""Optional offline check of the packaged file in a local Chromium browser."""

from pathlib import Path
import os
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM"))
    page = browser.new_page(viewport={"width": 1200, "height": 800})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.route("https://**/*", lambda route: route.abort())
    page.goto(Path("out/Starwake-64.html").resolve().as_uri())
    page.click("#launch")
    page.keyboard.down("ArrowDown")
    page.wait_for_function("r[80] > 147")
    page.keyboard.up("ArrowDown")
    page.click("#pause")
    snapshot = page.evaluate("Array.from(r)")
    image = page.evaluate("canvas.toDataURL()")
    page.select_option("#skin", "vic")
    assert image != page.evaluate("canvas.toDataURL()")
    assert snapshot == page.evaluate("Array.from(r)")
    page.click("#step")
    page.click("#next")
    assert page.evaluate("paused && r[8]===((1+" + str(snapshot[8]) + ")&255)")
    with page.expect_download() as grab:
        page.click("#download")
    game = Path(grab.value.path()).read_bytes()
    assert game[:2] == b"\x01\x08" and len(game) == 14337
    page.set_viewport_size({"width": 375, "height": 820})
    assert page.evaluate("document.body.scrollWidth <= innerWidth")
    page.wait_for_function("takes.length===8 || failed", timeout=120000)
    assert page.evaluate(
        "!failed && takes.every(b=>b.length===184320 && [0,1].every(c=>{const data=b.getChannelData(c);return data.every(Number.isFinite)&&data.some(v=>Math.abs(v)>.01)}))"
    )
    assert not errors, errors
    print("Browser passed. Both skins, PRG export and eight stereo violin phrases.")
    browser.close()
