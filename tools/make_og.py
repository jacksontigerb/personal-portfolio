"""Makes the 1200 x 630 share images in assets/og/ (what LinkedIn, iMessage and Slack show for a link).

Run from the repo root, with the path to a Chromium build:
  uv run --with pillow --with playwright python tools/make_og.py "/path/to/Chromium"
"""
import sys
import asyncio
from pathlib import Path
from PIL import Image

sys.path.insert(0, str(Path(__file__).parent))
import build_site as b  # noqa: E402

OUT = b.ROOT / "assets/og"
W, H = 1200, 630

CARD = """<!doctype html><html><head>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@100..125,400..900&display=block">
<style>
html,body{margin:0;width:1200px;height:630px;background:#0e0e0e}
body{display:flex;flex-direction:column;justify-content:center;padding:0 88px;box-sizing:border-box;
     font-family:Archivo;font-stretch:125%;font-weight:900;text-transform:uppercase;letter-spacing:-.01em;line-height:.92}
.n{color:#f2efe8;font-size:96px}
.k{color:#6ec8ff;font-size:52px;margin-top:28px}
</style></head><body><div class="n">Jackson<br>Brocklebank</div><div class="k">Engineering and websites</div></body></html>"""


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
    from playwright.async_api import async_playwright
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=exe)
        page = await browser.new_page(viewport={"width": W, "height": H})
        await page.set_content(CARD)
        await page.evaluate("document.fonts.load('expanded 900 96px Archivo').then(() => document.fonts.ready)")
        await page.wait_for_timeout(500)
        await page.screenshot(path=str(OUT / "home.jpg"), type="jpeg", quality=88)
        await browser.close()


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    for p in b.ENGINEERING + b.WEBSITES:
        if not p.get("href"):
            project_card(p).save(OUT / f"{p['slug']}.jpg", "JPEG", quality=82, optimize=True)
            print("wrote", p["slug"])
    asyncio.run(name_card(sys.argv[1]))
    print("wrote home")
