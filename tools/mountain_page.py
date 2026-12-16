"""Preview of the mountain home page (branch `mountain`). Takes the built index.html, swaps the backflip hero
for the mountain scene, keeps the card groups as the fallback for browsers without WebGL, and writes
mountain.html beside it. If the mountain is kept, this moves into build_site.py as the home page."""
import json
import re
from html import escape
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

# left to right across the range: Research, Websites (the middle, where the camera starts), Engineering
PEAKS = [
    ("Research", "research/", "bubble", [
        ("work/pfas-coating/", "PFAS free coating", "pfas"),
        ("research/curtin/", "Carbon capture", "curtin-grind"),
        ("research/redox/", "Flow batteries", "redox"),
    ]),
    ("Websites", "websites/", "gondola", [
        ("websites/nzgreen/", "nzgreen.tv", "nzgreen-heli"),
        ("websites/finley/", "Finley Dennison", "finley"),
        ("websites/dwr/", "Fluorine free DWR", "dwr"),
    ]),
    ("Engineering", "engineering/", "chair", [
        ("engineering/hydro/", "£50 hydroturbine", "hydro"),
        ("engineering/solar/", "Solar boat", "solar"),
        ("engineering/bridge/", "Balsa bridge", "bridge"),
        ("engineering/bikes/", "Brocklebikes", "bikes"),
        ("engineering/maze/", "Maze robot", "maze"),
    ]),
]

# stand ins until the real clips are in assets/video: {title, video, poster}
CLIPS = [
    dict(title="Powder", poster="assets/img/ski-powder-1600.webp"),
    dict(title="Hakuba", poster="assets/img/ski-1600.webp"),
]


def scene():
    lifts, labels = [], []
    for k, (name, href, kind, items) in enumerate(PEAKS):
        cards = "".join(
            f'<a class="cc" href="{h}"><span class="ph"><img src="assets/img/{img}-800.webp" alt="" '
            f'decoding="async"></span><span class="tt">{escape(t)} <span class="arrow" aria-hidden="true">→</span></span></a>'
            for h, t, img in items)
        lifts.append(f'<div class="lift" data-peak="{k}" data-kind="{kind}" aria-label="{name}">{cards}</div>')
        labels.append(f'<div class="peak" data-peak="{k}"><button type="button">{name}</button>'
                      f'<a href="{href}">All {name.lower()} <span class="arrow" aria-hidden="true">→</span></a></div>')
    tabs = "".join(f'<button type="button" aria-pressed="{"true" if k == 1 else "false"}">{p[0]}</button>'
                   for k, p in enumerate(PEAKS))
    return f"""<section class="mtn" aria-labelledby="name">
  <canvas aria-hidden="true"></canvas>
  <div class="sky"><h1 class="wide" id="name">Jackson Tiger<br>Brocklebank</h1><p>Materials engineer and web designer.</p></div>
  <div class="ui">
    {''.join(labels)}
    {''.join(lifts)}
    <button class="park" type="button"><i aria-hidden="true"></i>Park</button>
    <button class="step l" type="button" aria-label="Peak to the left">←</button>
    <button class="step r" type="button" aria-label="Peak to the right">→</button>
    <div class="tabs"><span class="pill" aria-hidden="true"></span>{tabs}</div>
  </div>
</section>"""


def clips():
    return (f"""<div class="clips" role="dialog" aria-modal="true" aria-label="Ski clips" data-clips='{escape(json.dumps(CLIPS))}'>
  <figure><figcaption></figcaption></figure>
  <button class="x" type="button" aria-label="Close">✕</button>
  <button class="cp" type="button" aria-label="Previous clip">←</button>
  <button class="cn" type="button" aria-label="Next clip">→</button>
</div>""")


def main():
    page = (ROOT / "index.html").read_text()
    page = re.sub(r'<link rel="preload" href="assets/img/(flip|splash)-sheet\.webp"[^>]*>\n', "", page)
    page = page.replace('<script src="assets/site.js" defer></script>',
                        '<link rel="stylesheet" href="assets/mountain.css">\n'
                        "<script>(function(r){try{var c=document.createElement('canvas');"
                        "r.classList.add(c.getContext('webgl2')||c.getContext('webgl')?'gl':'no-gl')}"
                        "catch(e){r.classList.add('no-gl')}})(document.documentElement);</script>\n"
                        '<script src="assets/site.js" defer></script>\n'
                        '<link rel="modulepreload" href="assets/vendor/three.module.min.js">\n'
                        '<script type="module" src="assets/mountain.js"></script>')
    page = page.replace('<body class="home hero-quiet">', '<body class="home mountain-page">')
    page = page.replace('<header class="nav over">', '<header class="nav over ink">')
    page, n = re.subn(r'<section class="leap".*?\n</section>', lambda m: scene(), page, flags=re.S)
    assert n == 1, "hero not found"
    page = page.replace('<section class="work" id="work">', '<section class="work fallback" id="work">')
    page = page.replace("</footer>\n", "</footer>\n" + clips() + "\n", 1)
    (ROOT / "mountain.html").write_text(page)
    print("wrote mountain.html")


if __name__ == "__main__":
    main()
