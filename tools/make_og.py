"""Makes the 1200 x 630 share images in assets/og/ (what LinkedIn, iMessage and Slack show for a link).

Run from the repo root, with the path to a Chromium build:
  uv run --with pillow --with playwright python tools/make_og.py "/path/to/Chromium"
"""
import sys
import asyncio
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from PIL import Image

sys.path.insert(0, str(Path(__file__).parent))
import build_site as b  # noqa: E402

OUT = b.ROOT / "assets/og"
W, H = 1200, 630

def project_card(p):
    im = Image.open(b.ROOT / f"assets/img/{p['img']}-1600.webp").convert("RGB")
    if p.get("bg"):
        canvas = Image.new("RGB", (W, H), p["bg"])
        im.thumbnail((W, H))
        canvas.paste(im, ((W - im.width) // 2, (H - im.height) // 2))
        return canvas
    scale = max(W / im.width, H / im.height)
    im = im.resize((round(im.width * scale), round(im.height * scale)), Image.LANCZOS)
    left, top = (im.width - W) // 2, (im.height - H) // 2
    return im.crop((left, top, left + W, top + H))


async def name_card(exe):
    """The home page's first screen at 1200 x 630, without the nav: the name in the sky over the backflip."""
    from playwright.async_api import async_playwright
    handler = partial(SimpleHTTPRequestHandler, directory=str(b.ROOT))
    handler.log_message = lambda *a: None
    server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        async with async_playwright() as pw:
            browser = await pw.chromium.launch(executable_path=exe)
            page = await browser.new_page(viewport={"width": W, "height": H}, reduced_motion="reduce")
            await page.goto(f"http://127.0.0.1:{server.server_port}/")
            await page.evaluate("document.fonts.ready")
            await page.add_style_tag(content=".nav{display:none}")
            await page.wait_for_timeout(600)
            await page.screenshot(path=str(OUT / "home.jpg"), type="jpeg", quality=86)
            await browser.close()
    finally:
        server.shutdown()


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    for p in b.RESEARCH + b.ENGINEERING + b.WEBSITES:
        if not p.get("href"):
            project_card(p).save(OUT / f"{p['slug']}.jpg", "JPEG", quality=82, optimize=True)
            print("wrote", p["slug"])
    asyncio.run(name_card(sys.argv[1]))
    print("wrote home")
