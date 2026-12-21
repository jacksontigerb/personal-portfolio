"""Card pictures for the website projects, made the way the client previews are (Website leads/Template/compose.py):
the whole first screen in a browser window with the site's address, and the phone view beside it (never over it), over a soft blur
of the site's own lead picture. Nothing is cropped, so no words get cut off.

    uv run --with pillow python tools/make_previews.py

Writes assets/img/<slug>-card-800.webp and -1600.webp (4:3), used by the home page and the Websites page.
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance, ImageFont

IMG = Path(__file__).resolve().parent.parent / "assets/img"
# slug: (desktop shot, phone shot, backdrop picture, address shown in the bar or "" for none)
SITES = {
    "nzgreen": ("nzgreen", "nzgreen-phone", "nzgreen-heli", "nzgreen.tv"),
    "finley": ("finley", "finley-phone", "finley", ""),
    "dwr": ("dwr", "dwr-phone", "dwr", "jacksontigerb.github.io/fluorine-free-DWR"),
}
W, H = 1600, 1200
FONT = ImageFont.truetype("/System/Library/Fonts/Helvetica.ttc", 17)


def load(name):
    return Image.open(IMG / f"{name}-1600.webp").convert("RGB")


def rounded(img, radius):
    m = Image.new("L", img.size, 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, img.width - 1, img.height - 1), radius, fill=255)
    return m


def place(canvas, img, x, y, radius):
    sh = Image.new("L", (img.width + 160, img.height + 160), 0)
    ImageDraw.Draw(sh).rounded_rectangle((80, 104, img.width + 80, img.height + 104), radius, fill=110)
    canvas.paste((0, 0, 0), (x - 80, y - 80), sh.filter(ImageFilter.GaussianBlur(30)))
    canvas.paste(img, (x, y), rounded(img, radius))


def make(desk, phone, back, domain):
    # backdrop: the site's own lead picture, blurred and lifted towards white, so three dark sites don't merge
    bg = load(back)
    s = max(W / bg.width, H / bg.height)
    bg = bg.resize((round(bg.width * s) + 2, round(bg.height * s) + 2), Image.LANCZOS)
    bg = bg.crop(((bg.width - W) // 2, (bg.height - H) // 2, (bg.width - W) // 2 + W, (bg.height - H) // 2 + H))
    soft = ImageEnhance.Color(bg.filter(ImageFilter.GaussianBlur(70))).enhance(1.8)
    canvas = Image.blend(soft, Image.new("RGB", (W, H), (255, 255, 255)), 0.66)

    # browser window, the whole first screen at 16:10
    BW, BAR = 1110, 40
    shot = load(desk).resize((BW, round(BW * 10 / 16)), Image.LANCZOS)
    win = Image.new("RGB", (BW, shot.height + BAR), (246, 245, 243))
    d = ImageDraw.Draw(win)
    for i, col in enumerate([(255, 95, 87), (254, 188, 46), (40, 200, 64)]):
        d.ellipse((20 + i * 22, 16, 33 + i * 22, 29), fill=col)
    if domain:
        tw = d.textlength(domain, font=FONT)
        pw = max(380, tw + 64)
        x0 = (BW - pw) / 2
        d.rounded_rectangle((x0, 8, x0 + pw, BAR - 8), 9, fill=(232, 231, 228))
        d.text(((BW - tw) / 2, 12), domain, fill=(60, 60, 60), font=FONT)
    win.paste(shot, (0, BAR))

    # phone, the first screen on a phone
    PH, bezel = 800, 12
    p = load(phone)
    p = p.resize((round(p.width * (PH - 2 * bezel) / p.height), PH - 2 * bezel), Image.LANCZOS)
    body = Image.new("RGB", (p.width + 2 * bezel, PH), (16, 16, 16))
    body.paste(p, (bezel, bezel), rounded(p, 40))

    # side by side, centred on the canvas together
    gap = 32
    wx = (W - (win.width + gap + body.width)) // 2
    place(canvas, win, wx, (H - win.height) // 2, 12)
    place(canvas, body, wx + win.width + gap, (H - PH) // 2, 48)
    return canvas


if __name__ == "__main__":
    for slug, args in SITES.items():
        im = make(*args)
        im.save(IMG / f"{slug}-card-1600.webp", "WEBP", quality=84, method=6)
        im.resize((800, 600), Image.LANCZOS).save(IMG / f"{slug}-card-800.webp", "WEBP", quality=82, method=6)
        print("wrote", f"{slug}-card")
