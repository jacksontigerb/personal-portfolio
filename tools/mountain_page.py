"""Preview of the mountain home page (branch `mountain-v2`). Takes the built index.html, swaps the backflip hero
for the mountain, keeps the card groups for browsers without WebGL, and writes mountain.html beside it.
If the mountain is kept, this moves into build_site.py as the home page.

The land is baked by tools/mountain/ from GSI Japan's elevation tiles."""
import re
from html import escape
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

# left to right across the range, as seen from the village: (name, section, projects as link, title, line, picture, crop, background)
PEAKS = [
    ("Websites", "websites/", [
        ("websites/nzgreen/", "nzgreen.tv", "A director of photography's new site", "nzgreen-card", "50% 50%", ""),
        ("websites/finley/", "Finley Dennison", "Concept for a wildlife photographer", "finley-card", "50% 50%", ""),
        ("websites/dwr/", "Fluorine free DWR", "My MSc results, made interactive", "dwr-card", "50% 50%", ""),
    ]),
    ("Research", "research/", [
        ("work/pfas-coating/", "PFAS free coating", "MSc project with Finisterre", "pfas", "50% 50%", ""),
        ("research/curtin/", "Carbon capture", "Ten weeks at Curtin University, Perth", "curtin-grind", "50% 50%", ""),
        ("research/redox/", "Flow batteries", "BEng dissertation, graded a first", "redox", "50% 50%", "#253e5d"),
    ]),
    ("Engineering", "engineering/", [
        ("engineering/hydro/", "£50 hydroturbine", "Powered a light bulb from a stream", "hydro", "50% 40%", ""),
        ("engineering/solar/", "Solar boat", "Raced in the Netherlands", "solar", "50% 50%", ""),
        ("engineering/bridge/", "Balsa bridge", "The only one in the group to hold", "bridge", "50% 50%", ""),
        ("engineering/bikes/", "Brocklebikes", "495+ bikes fixed", "bikes", "50% 50%", ""),
    ]),
]


def scene():
    arrow = '<span class="arrow" aria-hidden="true">{}</span>'
    stops = "".join(
        f'\n    <h2 class="sr">{name}</h2>' + "".join(
            f'\n    <article class="stop" data-peak="{k}" data-img="assets/img/{im}-{"1600" if im.endswith("card") else "800"}.webp" data-op="{op}" data-bg="{bg}">'
            f'<h3 class="wide"><a href="{h}">{escape(t)}</a></h3><p>{escape(l)}</p><a class="do" href="{h}">View project {arrow.format("→")}</a></article>' for h, t, l, im, op, bg in items)
        for k, (name, _, items) in enumerate(PEAKS))
    tags = "".join(f'<button class="tag" type="button">{p[0]}</button>' for p in PEAKS)
    index = "".join(
        f'<div class="group"><span class="label">{name}</span><div class="thumbs">' + "".join(
            f'<button class="thumb" type="button" aria-label="{escape(t)}" title="{escape(t)}"><img src="assets/img/{im}-800.webp" alt="" loading="lazy" decoding="async" style="object-position:{op}"></button>' for _, t, _, im, op, _ in items)
        + "</div></div>" for name, _, items in PEAKS)
    return f"""<section class="mtn" aria-labelledby="name">
  <div class="view">
    <div class="stage"><canvas aria-hidden="true"></canvas>
    <div class="name on"><h1 class="wide" id="name">Jackson Tiger<br>Brocklebank</h1><p>Materials engineer and web designer.</p><button class="do begin" type="button">See the work {arrow.format("↓")}</button></div>
    {tags}{stops}
    </div>
    <nav class="index" aria-label="Projects">{index}</nav>
  </div>
</section>"""


def main():
    page = (ROOT / "index.html").read_text()
    page = re.sub(r'<link rel="preload" href="assets/img/(flip|splash)-sheet\.webp"[^>]*>\n', "", page)
    page = page.replace('<script src="assets/site.js" defer></script>',
                        '<link rel="stylesheet" href="assets/mountain.css">\n'
                        "<script>(function(r){try{var c=document.createElement('canvas');"
                        "r.classList.add(c.getContext('webgl2')&&'DecompressionStream' in window?'gl':'no-gl')}"
                        "catch(e){r.classList.add('no-gl')}})(document.documentElement);</script>\n"
                        '<script src="assets/site.js" defer></script>\n'
                        '<link rel="modulepreload" href="assets/vendor/three.module.min.js">\n'
                        '<link rel="modulepreload" href="assets/mountain-shaders.js">\n'
                        '<link rel="modulepreload" href="assets/mountain-lift.js">\n'
                        '<script type="module" src="assets/mountain.js" onerror="document.documentElement.classList.replace(\'gl\',\'no-gl\')"></script>')
    page = re.sub(r'<body class="home[^"]*">', '<body class="home mountain-page">', page)
    page, n = re.subn(r'<section class="leap".*?\n</section>', lambda m: scene(), page, flags=re.S)
    assert n == 1, "hero not found"
    page = page.replace('<section class="work" id="work">', '<section class="work fallback" id="work">')
    page = page.replace('<span class="copy">', '<a class="credit" href="https://maps.gsi.go.jp/development/ichiran.html">Terrain: GSI Japan</a>\n    <span class="copy">', 1)
    (ROOT / "mountain.html").write_text(page)
    print("wrote mountain.html")


if __name__ == "__main__":
    main()
