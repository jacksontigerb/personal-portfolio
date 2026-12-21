"""Writes every page of the site from the content below.

Run from the repo root:  python3 tools/build_site.py
The PFAS case study in work/pfas-coating/ is written by hand; only its footer and scripts are kept in step here.
Share images in assets/og/ come from tools/make_og.py (run it after changing a hero image).
The backflip on the home page is a sprite sheet made by the scripts in tools/flip/; its numbers are in tools/flip.json.
"""
import json
from pathlib import Path
from html import escape

ROOT = Path(__file__).resolve().parent.parent
SITE = "https://jacksontigerbrocklebank.com/"
EMAIL = "jacksontiger2004@icloud.com"
LINKEDIN = "https://www.linkedin.com/in/jacksontigerb"

# Advance of each character in the heading face (Archivo, 125% wide, weight 900, tracking -.03em), in ems.
# Measured in the browser; used to size each page title so its longest word fits.
ADV = {'0': .781, '1': .701, '2': .779, '3': .783, '4': .789, '5': .783, '6': .785, '7': .725, '8': .798,
       '9': .785, 'A': .924, 'B': .9, 'C': .909, 'D': .903, 'E': .83, 'F': .777, 'G': .982, 'H': .979,
       'I': .365, 'J': .734, 'K': .958, 'L': .756, 'M': 1.148, 'N': .977, 'O': .978, 'P': .835, 'Q': .978,
       'R': .913, 'S': .852, 'T': .847, 'U': .959, 'V': .908, 'W': 1.2, 'X': .931, 'Y': .936, 'Z': .847,
       'a': .778, 'b': .765, 'c': .779, 'd': .765, 'e': .781, 'f': .496, 'g': .768, 'h': .758, 'i': .314,
       'j': .312, 'k': .743, 'l': .314, 'm': 1.171, 'n': .758, 'o': .78, 'p': .765, 'q': .765, 'r': .485,
       's': .717, 't': .515, 'u': .758, 'v': .72, 'w': 1.137, 'x': .801, 'y': .72, 'z': .655, '£': .769,
       '.': .351, ',': .351, ':': .341, "'": .294, '’': .294}


def fit(title):
    """Em width of the longest word in a heading, with a little room to spare."""
    return round(max(sum(ADV.get(c, .8) for c in w) for w in title.split()) * 1.03, 2)


# ---------------------------------------------------------------- content

LEDE = "Renewable energy engineering at Exeter, then materials science at UCL. I'd like to work along the spectrum where the two meet."

ABOUT_LEAD = ("I grew up between Windsor, Cornwall and London, surfing, climbing, studying and getting outside "
              "whenever I could, and now I'm in Hakuba for a ski season. Trying a bit of everything and getting stuck in "
              "sums me up pretty well.")
ABOUT = ["I studied renewable energy engineering at Exeter and materials science at UCL. I also taught myself bike repair "
         "well enough to run a small business, and I make websites for directors of photography and camera operators."]
# The career half of the old About, at the top of the Research page.
RESEARCH_LEDE = ("In autumn 2026 I was at Curtin University in Perth working on carbon capture. Long term, I want to work "
                 "where materials and clean energy meet.")

ALTS = {
    "pfas": "A water droplet coming down onto a coated sample in the goniometer",
    "curtin-grind": "Grinding the precursor powder by hand in an agate mortar",
    "curtin-mill": "The ball mill's control panel",
    "curtin-powder": "Fired powder in a mortar, ready to grind",
    "curtin-furnace": "The furnace used to fire each batch",
    "redox": "Dissertation cover: Redox Flow Batteries in Coupling Renewable Energy Sources, University of Exeter, April 2025",
    "hydro": "The hydroturbine, built from an orange pipe, being tested in a stream",
    "solar": "The solar boat team in blue lab coats working on the hull in the workshop",
    "bridge": "Building the balsa bridge in the workshop with two teammates",
    "bikes": "A bike on the repair stand in the garden",
    "maze": "The maze robot's wiring, sensors and wheels",
    "maze-shell": "The robot's 3D printed shell, painted in tiger stripes",
    "nzgreen": "The nzgreen.tv homepage with Chris's showreel playing",
    "nzgreen-photo": "The photography page on nzgreen.tv",
    "nzgreen-phone": "nzgreen.tv on a phone",
    "dwr": "The fluorine free DWR site's homepage",
    "dwr-results": "The results page, with charts for every coating",
    "dwr-phone": "The fluorine free DWR site on a phone",
    "finley": "Finley Dennison's homepage, a razorbill in the rain behind his signature",
    "finley-stories": "The stories index on Finley's site",
    "finley-viewer": "A puffin open in the full screen photo viewer",
    "finley-phone": "Finley's site on a phone",
}

HID = ' aria-hidden="true"'

# The home page's opening. "leap": the name set into the film photo, big and in three cuts. "quiet": the same
# photo and backflip, the name in one calm block. "split": white, name and intro on the left, the photo on the right.
HERO = "quiet"
# The name's colour over the photo: "dark" sets it in black on a lifted sky, "light" is the old white on a darkened one.
HERO_INK = "dark"
INTRO = "Materials engineer and web designer."

# Where he is, for the clock in the footer. Change it when he moves.
PLACE, ZONE = "Hakuba", "Asia/Tokyo"

# The home page (link, title, picture, crop, one line). Websites is the main section, three in a row, each a preview of the site
# in a browser and a phone (tools/make_previews.py). Research and Engineering share a row underneath, two projects each.
GROUPS = [
    ("Websites", "websites/", [("websites/nzgreen/", "nzgreen.tv", "nzgreen-card", "center", "A director of photography's new site"),
                               ("websites/finley/", "Finley Dennison", "finley-card", "center", "Concept for a wildlife photographer"),
                               ("websites/dwr/", "Fluorine free DWR", "dwr-card", "center", "My MSc results, made interactive")]),
    ("Research", "research/", [("work/pfas-coating/", "PFAS free coating", "pfas", "center", "MSc project with Finisterre"),
                               ("research/curtin/", "Carbon capture", "curtin-grind", "center", "Ten weeks at Curtin University, Perth")]),
    ("Engineering", "engineering/", [("engineering/hydro/", "£50 hydroturbine", "hydro", "center 40%", "Powered a light bulb from a stream"),
                                     ("engineering/solar/", "Solar boat", "solar", "center", "Raced in the Netherlands")]),
]

RESEARCH = [
    dict(slug="pfas", href="../work/pfas-coating/", title="PFAS free coating", img="pfas",
         line="My MSc at UCL, with Finisterre. 132 to 135° on cotton, matching Finisterre's own finish on their fabric (132°)."),
    dict(slug="curtin", title="Carbon capture", img="curtin-grind",
         line="Made strontium orthosilicate at Curtin University, Perth, and measured how quickly it takes up CO₂.",
         lede="Ten weeks at Curtin University in Perth as a visiting research associate, studying how a silicate takes up CO₂ in water. A model for carbon removal on mine sites.",
         facts=[("Where", "CAEMT, WASM, Curtin"), ("When", "Sep to Nov 2026"),
                ("Largest batch", "107 g, ground by hand"), ("Result", "Fully carbonated in 1 hour")],
         body=["I made Sr₂SiO₄ by solid state reaction, scaled it up forty times to 107 g, and checked each batch by XRD.",
               "In CO₂ saturated water it turned fully to strontium carbonate within an hour. The calcium version nearly did. Forsterite didn't react at all."],
         gallery=["curtin-mill", "curtin-powder", "curtin-furnace"]),
    dict(slug="redox", title="Flow batteries", img="redox", bg="#253e5d",
         line="My BEng dissertation, graded a first. Five grid storage chemistries compared, and vanadium was the strongest option for grid storage.",
         lede="My BEng dissertation at Exeter, on redox flow batteries for storing wind and solar on the grid. Graded a first.",
         facts=[("Chemistries", "5 compared"), ("Interviews", "3, industry and research"),
                ("Grade", "First")],
         body=["Flow batteries keep energy in tanks and power in a separate stack, so each can be sized on its own. I compared zinc bromine, iron chromium, metal air, lithium based and vanadium.",
               "Vanadium was the best fit for grid scale: the electrolyte can't contaminate itself, and a stack lasts 10,000 to 20,000 deep cycles."]),
]

ENGINEERING = [
    dict(slug="hydro", title="£50 hydroturbine", img="hydro",
         line="Built at Exeter for about £50. Our first prototype powered a light bulb from a stream.",
         lede="A hydroturbine built at Exeter for about £50, then tested in a stream. It made enough power to light a bulb."),
    dict(slug="solar", title="Solar boat", img="solar",
         line="An Exeter team build, designed, machined and raced in the Netherlands.",
         lede="A solar powered boat I helped build at Exeter, then raced with the team in the Netherlands.",
         body=["I worked on the CAD and in the workshop, modelling parts in Onshape and then machining them, including some aluminium brackets I made on the lathe and bandsaw. I learnt to work with fibreglass while we were building it, and helped the finance team budget for the solar panels too.",
               "We took it to the Ultimate Solar Boat Challenge. We didn't win, but in eight months it went from a drawing to something that got in the water and held together."]),
    dict(slug="bridge", title="Balsa bridge", img="bridge",
         line="A team build at Exeter, from project management to mechanical design. The only bridge in our group to hold under full load.",
         lede="A team balsa bridge at Exeter, and the only one in the group to hold on test day.",
         body=["I was on the design team, and spent an afternoon making a small prototype before the real thing. When I pushed it from the side it fell almost immediately, so we made sure the final one had lateral support.",
               "On the day we had two hours and one attempt. Ours held a large radio controlled car with no structural damage, while the others wobbled and cracked or collapsed sideways."]),
    dict(slug="bikes", title="Brocklebikes", img="bikes",
         line="A bike repair business I started at sixteen. 495+ bikes fixed.",
         lede="I started repairing bikes at sixteen and taught myself as I went. More than 495 bikes fixed, and a winter service run with my dad in 2026."),
    dict(slug="maze", title="Maze robot", img="maze", hidden=True,   # page kept for old links, off the Engineering page
         line="An Arduino robot we built at Exeter. It solved the maze on its own.",
         lede="Built at Exeter with ultrasonic sensors, control logic and a lot of soldering, in a 3D printed shell we designed. It found its own way through the maze.",
         gallery=["maze-shell"]),
]

WEBSITES = [
    dict(slug="nzgreen", title="nzgreen.tv", img="nzgreen", card="nzgreen-card", url="https://nzgreen.tv/",
         line="Site for Chris Kirkham, a director of photography who has filmed in 132 countries.",
         lede="A new site for Chris Kirkham, director of photography. Built for producers deciding who to hire.",
         facts=[("Client", "Chris Kirkham, NZ Greenroom"), ("Launched", "December 2026"),
                ("Built", "Custom WordPress theme")],
         body=["His showreel opens the site, full screen. The photography follows his own album, and live clocks show the time in six cities."],
         gallery=["nzgreen-photo", "nzgreen-phone"]),
    dict(slug="finley", title="Finley Dennison", img="finley", card="finley-card",
         line="A concept site for a wildlife photographer, built around his stories.",
         lede="A concept site for Finley Dennison, a wildlife photographer. His work grouped into stories, each opening on one full screen photograph.",
         facts=[("Client", "Finley Dennison, wildlife photographer"), ("Status", "Concept, December 2026"),
                ("Built", "Hand coded")],
         body=["Every gallery row fits edge to edge on any screen, and any photo opens full screen."],
         gallery=["finley-stories", "finley-viewer", "finley-phone"]),
    dict(slug="dwr", title="Fluorine free DWR", img="dwr", card="dwr-card",
         url="https://jacksontigerb.github.io/fluorine-free-DWR/",
         line="The site for my MSc research, with interactive results.",
         lede="A site for my MSc research on PFAS free water repellent coatings. Results anyone can explore.",
         facts=[("Pages", "Project, results, wetting model"), ("Built", "Hand coded, interactive charts")],
         body=["Seven samples on two fabrics, tracked through washing and abrasion. A wetting model explains why contact angle alone isn't enough."],
         gallery=["dwr-results", "dwr-phone"]),
]

DEGREES = [("MSc Advanced Materials Science", "UCL, Distinction"),
           ("BEng Renewable Energy Engineering", "Exeter, 2:1 with a first class dissertation")]

ABOUT_PICS = [("ski-powder", "Skiing fresh powder in falling snow", "center 55%"),
              ("dolomites", "A backflip off a rock into an alpine lake in the Dolomites", "30% center"),
              ("surf-cornwall", "Surfing in Cornwall, carving off the top of a wave", "35% center"),
              ("portrait", "Jackson, photographed on film", "58% 40%"),
              ("senegal-fish", "Out fishing on a pirogue off Senegal, a fresh catch held up behind", "40% center"),
              ("dolomites-dusk", "Looking out over the Dolomites at dusk", "center 70%"),
              ("graduation", "Graduation day with family", "75% center")]

# Old addresses on experience.html, sent to where that work lives now.
OLD_ANCHORS = {"p-pfas": "work/pfas-coating/", "p-curtin": "research/curtin/",
               "p-redox": "research/redox/", "p-hydro": "engineering/hydro/",
               "p-solar": "engineering/solar/", "p-bridge": "engineering/bridge/",
               "p-bikes": "engineering/bikes/", "p-maze": "engineering/maze/",
               "p-site": "websites/", "contact": "./#contact"}

# Pages that moved when Research got its own section: old address, new address.
MOVED = {"engineering/curtin/": "research/curtin/", "engineering/redox/": "research/redox/"}

# The backflip's sprite sheet: frame count, grid, cell size (% of the photo's width), the film cutout's
# centre (% of the photo), and for each frame the top and bottom of the figure and the x of its lowest part
# (fractions of a cell, from its centre). tools/flip/README.md says how they were made.
FLIP = json.loads((ROOT / "tools/flip.json").read_text())
# The splash, cut from the same phone video: frame count, grid, cell width (% of the photo's width), its
# aspect, where he goes in (fractions of a cell) and each frame's start in ms (the last number is the end).
SPLASH = json.loads((ROOT / "tools/splash.json").read_text())
# The water line where he goes into the lake, and the far shore, in the film photo's pixels (1600 x 1080).
# Once his hands are below the far shore he looks to be in the water, so from there he goes in by himself.
# How far out he goes in is --ex in site.css: further on wide screens, so he crosses the name.
WATER_Y, SHORE_Y = 1000, 944

# ---------------------------------------------------------------- images

def _webp_size(path):
    b = path.read_bytes()[:30]
    kind = b[12:16]
    if kind == b"VP8 ":
        return int.from_bytes(b[26:28], "little") & 0x3FFF, int.from_bytes(b[28:30], "little") & 0x3FFF
    if kind == b"VP8L":
        bits = int.from_bytes(b[21:25], "little")
        return (bits & 0x3FFF) + 1, ((bits >> 14) & 0x3FFF) + 1
    return int.from_bytes(b[24:27], "little") + 1, int.from_bytes(b[27:30], "little") + 1  # VP8X


def pic(name, alt, up, sizes, cls="", eager=False, vt="", style=""):
    small = _webp_size(ROOT / f"assets/img/{name}-800.webp")
    big = _webp_size(ROOT / f"assets/img/{name}-1600.webp")
    src = f"{up}assets/img/{name}-800.webp"
    srcset = f"{src} {small[0]}w"
    if big[0] > small[0]:
        srcset += f", {up}assets/img/{name}-1600.webp {big[0]}w"
    css = ";".join(x for x in (f"view-transition-name:{vt}" if vt else "", style) if x)
    load = 'fetchpriority="high"' if eager else 'loading="lazy"'
    cls = f' class="{cls}"' if cls else ""
    css = f' style="{css}"' if css else ""
    return (f'<img src="{src}" srcset="{srcset}" sizes="{sizes}" width="{big[0]}" height="{big[1]}" '
            f'alt="{escape(alt)}" {load} decoding="async"{cls}{css}>')


def cover(name, box, *widths):
    """A sizes list for a picture cropped to fill a box of the given aspect ratio. A wide photo in a narrower box
    is shown wider than the box, so the browser is told so and picks a sharp enough file.
    widths: (min viewport width or 0, box width in vw), largest viewport first."""
    w, h = _webp_size(ROOT / f"assets/img/{name}-1600.webp")
    f = max(1, (w / h) / box)
    return ", ".join(f"(min-width: {m}px) {round(v * f)}vw" if m else f"{round(v * f)}vw" for m, v in widths)


def contain(p):
    return f"object-fit:contain;background:{p['bg']}" if p.get("bg") else ""

# ---------------------------------------------------------------- template

ICON = ("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'><rect width='64' height='64' "
        "fill='%231f3cff'/><text x='32' y='45' text-anchor='middle' font-family='Arial Black,Arial' font-weight='900' "
        "font-size='30' fill='%23ffffff'>JB</text></svg>")

SECTIONS = {"web": "websites", "res": "research", "eng": "engineering"}


def nav_html(up, nav="", over=False):
    cur = lambda n: ' aria-current="page"' if n == nav else ""
    return f"""<a class="skip" href="#main">Skip to content</a>
<header class="nav{' over' if over else ''}"><div class="wrap">
  <a class="brand" href="{up or './'}" aria-label="Jackson Brocklebank, home"><span class="full">Jackson Brocklebank</span><span class="short">JB</span></a>
  <nav aria-label="Main"><ul>
    <li><a href="{up}websites/"{cur('web')}>Websites</a></li>
    <li><a href="{up}research/"{cur('res')}>Research</a></li>
    <li><a href="{up}engineering/"{cur('eng')}>Engineering</a></li>
    <li><a href="#contact">Contact</a></li>
  </ul></nav>
</div></header>"""


def footer_html():
    return f"""<footer id="contact" class="band"><div class="wrap">
  <div class="cta">
    <p class="wide big"><a href="mailto:{EMAIL}">Get in touch</a></p>
    <a class="round" href="mailto:{EMAIL}" aria-label="Email me"><span class="arrow" aria-hidden="true">→</span></a>
  </div>
  <div class="links">
    <a href="mailto:{EMAIL}">{EMAIL}</a>
    <a href="{LINKEDIN}" rel="me">LinkedIn</a>
    <span class="clock" data-zone="{ZONE}">{PLACE} <time></time></span>
    <span class="copy">© 2026 Jackson Brocklebank</span>
  </div>
</div></footer>"""


def page(title, desc, body, up, nav="", path="", og="home", extra_head="", home=False, over=None):
    return f"""<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{escape(title)}</title>
<meta name="description" content="{escape(desc)}">
<meta name="theme-color" content="#ffffff">
<link rel="canonical" href="{SITE}{path}">
<meta property="og:type" content="website">
<meta property="og:url" content="{SITE}{path}">
<meta property="og:title" content="{escape(title)}">
<meta property="og:description" content="{escape(desc)}">
<meta property="og:image" content="{SITE}assets/og/{og}.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="{ICON}">
<link rel="preload" href="{up}assets/fonts/archivo-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="{up}assets/site.css">
<script>(function(d){{var r=d.documentElement;r.classList.add('fl','js');var go=function(){{r.classList.remove('fl')}};setTimeout(go,1500);if(d.fonts&&d.fonts.load){{d.fonts.load("900 125% 1em Archivo").then(go,go)}}else{{go()}}}})(document);</script>
<script src="{up}assets/site.js" defer></script>{extra_head}
</head>
<body{' class="home hero-' + HERO + ' ink-' + HERO_INK + '"' if home else ""}>
{nav_html(up, nav, over=home if over is None else over)}
<main id="main">
{body}
</main>
{footer_html()}
</body>
</html>
"""


def tile(p, up, i=0, n=1):
    own = not p.get("href")
    last = i == n - 1                                      # the last tile runs two wide where a row would end short
    wide3, wide2 = (last and n % 3 == 2) or n == 4, last and n % 2 == 1   # four go two by two
    sizes = (f"(min-width: 1000px) {66 if wide3 else 33}vw, (min-width: 560px) {100 if wide2 else 50}vw, 100vw"
             if p.get("bg") else
             cover(p.get('card', p['img']), 4 / 3, (1000, (50 if n == 4 else 66) if wide3 else 33), (560, 100 if wide2 else 50), (0, 100)))
    img = pic(p.get('card', p['img']), '', up, sizes, vt=f"vt-{p['slug']}" if own and not p.get('card') else "", style=contain(p))
    return f"""<a class="tile rv" href="{p.get('href') or p['slug'] + '/'}">
  <div class="pic">{img}</div>
  <div class="txt"><h2 class="wide">{p['title']}</h2><p>{p['line']}</p></div>
</a>"""


def project_page(p, section, items, label):
    up = "../../"
    facts = "".join(f"<div><dt>{k}</dt><dd>{v}</dd></div>" for k, v in p.get("facts", []))
    facts = f'<dl class="facts">{facts}</dl>' if facts else ""
    body = "".join(f"<p>{t}</p>" for t in p.get("body", []))
    body = f'<div class="body">{body}</div>' if body else ""
    gal = ""
    if p.get("gallery"):
        figs = ""
        for n in p["gallery"]:
            cls = ' class="phone"' if n.endswith("phone") else ""
            figs += f'<figure{cls}>{pic(n, ALTS[n], up, "(max-width: 800px) 100vw, 50vw")}</figure>'
        gal = f'<div class="gallery">{figs}</div>'
    visit = (f'<div class="btns"><a class="btn solid" href="{p["url"]}">Visit {p["title"]} '
             f'<span class="arrow" aria-hidden="true">→</span></a></div>') if p.get("url") else ""
    own = [x for x in items if not x.get("href") and not x.get("hidden")]
    nxt = own[(own.index(p) + 1) % len(own)] if p in own else own[0]
    folder = SECTIONS[section]
    w, h = _webp_size(ROOT / f"assets/img/{p['img']}-1600.webp")
    portrait = h > w
    hero = pic(p['img'], ALTS[p['img']], up,
               '(min-width: 801px) 45vw, 100vw' if portrait else '(min-width: 1320px) 1192px, 100vw',
               cls='hero-img', eager=True, vt=f"vt-{p['slug']}", style=contain(p))
    html = f"""<div class="wrap">
  <div class="p-top{' portrait' if portrait else ''}">
  <div class="p-head">
    <h1 class="wide" style="--fit:{fit(p['title'])}">{p['title']}</h1>
    <p class="lede">{p.get('lede', p['line'])}</p>
    {visit}
  </div>
  {hero}
  </div>
  {facts}
  {body}
  {gal}
  <nav class="next" aria-label="More {label}">
    <a href="../">← All {label}</a>
    <a href="../{nxt['slug']}/">Next: {nxt['title']} →</a>
  </nav>
</div>"""
    return page(f"{p['title']} | Jackson Brocklebank", p.get("lede", p["line"]), html, up,
                nav=section, path=f"{folder}/{p['slug']}/", og=p["slug"])

# ---------------------------------------------------------------- pages

def home(hero=None):
    global HERO
    HERO = hero or HERO
    up = ""
    person = json.dumps({
        "@context": "https://schema.org", "@type": "Person", "name": "Jackson Brocklebank",
        "alternateName": "Jackson Tiger Brocklebank", "url": SITE, "jobTitle": "Materials engineer",
        "alumniOf": [{"@type": "CollegeOrUniversity", "name": "University College London"},
                     {"@type": "CollegeOrUniversity", "name": "University of Exeter"}],
        "sameAs": [LINKEDIN]}, ensure_ascii=False)
    def card(h, t, im, op, line, box, sizes):
        bg = next((x.get("bg") for x in RESEARCH if x["img"] == im and x.get("bg")), None)
        style = f"object-fit:contain;background:{bg}" if bg else f"object-position:{op}"
        return (f'<a class="card rv" href="{h}"><div class="pic">'
                f'{pic(im, "", up, cover(im, box, *sizes), style=style)}</div>'
                f'<h3>{t}</h3><p>{line}</p></a>')
    head = lambda name, href: (f'<div class="s-head"><h2 class="wide">{name}</h2>'
                               f'<a class="more" href="{href}">All {name.lower()} <span class="arrow" aria-hidden="true">→</span></a></div>')
    (wname, whref, wcards), *rest = GROUPS
    webs = "".join(card(*c, 4 / 3, ((801, 33), (0, 100))) for c in wcards)
    halves = "".join(f"""
    <div class="sec">{head(name, href)}<div class="two">{"".join(card(*c, 4 / 3, ((801, 24), (0, 48))) for c in cards)}</div></div>"""
                     for name, href, cards in rest)
    work = f"""
  <div class="sec">{head(wname, whref)}<div class="three">{webs}</div></div>
  <div class="pair" id="projects">{halves}
  </div>"""
    strip = lambda hidden: "".join(
        f'<figure{HID if hidden else ""}>'
        f'{pic(n, "" if hidden else a, up, "(max-width: 800px) 60vw, 30vw", style=f"object-position:{op}")}</figure>'
        for n, a, op in ABOUT_PICS)
    pics = f'<div class="track">{strip(False)}{strip(True)}</div>'
    about = f'<p class="lead">{ABOUT_LEAD}</p>' + "".join(f"<p>{t}</p>" for t in ABOUT)
    F, S = FLIP, SPLASH
    nums = lambda xs: ",".join(f"{x:g}" for x in xs)
    diver = (f'<div class="diver" aria-hidden="true" data-frames="{F["frames"]}" data-cols="{F["cols"]}" '
             f'data-rows="{F["rows"]}" data-cell="{F["cell_pct"]}" data-x="{F["film_x"]}" data-y="{F["film_y"]}" '
             f'data-water="{WATER_Y / 10.8:.4f}" data-shore="{SHORE_Y / 10.8:.4f}" '
             f'data-top="{nums(F["top"])}" data-bottom="{nums(F["bottom"])}"></div>')
    # the splash's cell sits with the point where he goes in on the water, right of the gauge post
    cell_h = S["w"] * 16 / S["aspect"]
    top = (WATER_Y - S["by"] * cell_h) / 10.8
    splash = (f'<div class="splash" aria-hidden="true" data-frames="{S["frames"]}" data-cols="{S["cols"]}" '
              f'data-rows="{S["rows"]}" data-t="{nums(S["t"])}" '
              f'style="--bx:{S["bx"] * S["w"]:.3f}%;top:{top:.3f}%;width:{S["w"]}%;aspect-ratio:{S["aspect"]}"></div>')
    name = ('<h1 class="name" id="name"><span class="n1">Jackson</span> <span class="n2">Tiger</span> <span class="n3">Brocklebank</span></h1>'
            if HERO == "leap" else
            f'<div class="calm"><h1 class="wide" id="name">Jackson Tiger<br>Brocklebank</h1><p>{INTRO}</p>'
            '<div class="doors"><a href="websites/">Websites</a><a href="#projects">Engineering and research</a></div></div>')
    leap = f"""<section class="leap" aria-labelledby="name">
  <div class="stage">
    <img class="bg" src="assets/img/dolomites-bg.webp" width="1600" height="1080" alt="A backflip off a rock into an alpine lake in the Dolomites, with friends watching from the top" fetchpriority="high">
    <i class="scrim"></i>
    {name}{'<i class="trees"></i>' if HERO == "leap" else ""}
    <img class="me" src="assets/img/dolomites-me.webp" width="188" height="136" alt="" fetchpriority="high" style="left:26.875%;top:35.556%;width:11.75%">
    {diver}
    {splash}
  </div>
</section>"""
    split = f"""<section class="split"><div class="wrap">
  <div class="s-txt">
    <h1 class="wide">Jackson Tiger<br>Brocklebank</h1>
    <p>{INTRO} Renewable energy at Exeter, materials science at UCL.</p>
    <div class="btns"><a class="btn solid" href="#work">See the work <span class="arrow" aria-hidden="true">→</span></a><a class="btn" href="#contact">Get in touch</a></div>
  </div>
  <figure class="s-pic">{pic("dolomites", "A backflip off a rock into an alpine lake in the Dolomites, with friends watching from the top", up, "(max-width: 800px) 100vw, 55vw", eager=True)}</figure>
</div></section>"""
    html = (split if HERO == "split" else leap) + f"""
<section class="work" id="work"><div class="wrap">{work}
</div></section>

<section class="about" id="about"><div class="wrap">
  <div class="a-head"><h2 class="wide">About</h2>
    <figure class="me-pic rv">{pic("me-sunset", "Jackson at sunset by the sea", up, "(max-width: 800px) 70vw, 26vw")}</figure></div>
  <div class="txt rv">{about}</div>
</div>
<div class="strip">{pics}</div></section>"""
    head = (f'\n<link rel="preload" href="assets/img/flip-sheet.webp" as="image" fetchpriority="low">'
            f'\n<link rel="preload" href="assets/img/splash-sheet.webp" as="image" fetchpriority="low">'
            f'\n<script type="application/ld+json">{person}</script>')
    return page("Jackson Brocklebank | Materials engineer and web designer",
                "Materials engineer and web designer. PFAS free coatings, carbon capture, flow batteries and websites.",
                html, up, extra_head=head if HERO != "split" else "", home=True, over=HERO != "split")


def websites():
    up = "../"
    cases = "".join(tile(p, up, i, len(WEBSITES)) for i, p in enumerate(WEBSITES))
    html = f"""<div class="wrap">
  <div class="p-head"><h1 class="wide" style="--fit:{fit('Websites')}">Websites</h1>
    <p class="lede">Hand built sites for filmmakers, photographers and research.</p></div>
  <div class="tiles">{cases}</div>
</div>
<section class="together"><div class="wrap">
  <h2 class="wide">Working together</h2>
  <div class="rv"><p>Tell me what the site is for and who it's for. You get a full design to react to, then I build it, test it on every screen and put it live.</p>
  <p>Sites start from £750 (A$1,500), and you can add new work yourself.</p>
  <div class="btns"><a class="btn solid" href="mailto:{EMAIL}?subject=Website">Email me about a site <span class="arrow" aria-hidden="true">→</span></a></div></div>
</div></section>"""
    return page("Websites | Jackson Brocklebank", ("Hand built websites by Jackson Brocklebank: nzgreen.tv for director of photography Chris Kirkham, "
                 "a concept for wildlife photographer Finley Dennison, and a site for his MSc research."), html, up,
                nav="web", path="websites/")


def section_page(key, title, items, desc, head):
    up = "../"
    items = [p for p in items if not p.get("hidden")]
    tiles = "".join(tile(p, up, i, len(items)) for i, p in enumerate(items))
    html = f"""<div class="wrap">
  <div class="p-head"><h1 class="wide" style="--fit:{fit(title)}">{title}</h1>{head}</div>
  <div class="tiles{' four' if len(items) == 4 else ''}">{tiles}</div>
</div>"""
    return page(f"{title} | Jackson Brocklebank", desc, html, up, nav=key, path=f"{SECTIONS[key]}/")


def research():
    degrees = "".join(f"<li><strong>{d}</strong><span>{g}</span></li>" for d, g in DEGREES)
    return section_page("res", "Research", RESEARCH,
                        "MSc Advanced Materials Science, UCL (Distinction). BEng Renewable Energy Engineering, Exeter. "
                        "PFAS free coatings, carbon capture and flow batteries.",
                        f'\n    <p class="lede">{RESEARCH_LEDE}</p>\n    <ul class="degrees">{degrees}</ul>')


def engineering():
    return section_page("eng", "Engineering", ENGINEERING,
                        "Builds by Jackson Brocklebank: a £50 hydroturbine, a solar boat, a balsa bridge and a bike repair business.",
                        "")


def not_found():
    up = "/"
    html = f"""<div class="wrap"><div class="p-head">
  <h1 class="wide" style="--fit:{fit('Not found')}">Not found</h1>
  <p class="lede">That page doesn't exist, or it moved in the redesign.</p>
  <div class="btns"><a class="btn solid" href="{up}">Home</a><a class="btn" href="{up}websites/">Websites</a><a class="btn" href="{up}research/">Research</a><a class="btn" href="{up}engineering/">Engineering</a></div>
</div></div>"""
    return page("Not found | Jackson Brocklebank", "Page not found.", html, up, path="404.html")


def redirect(to, anchors=None):
    script = ""
    if anchors:
        script = (f"<script>var m={json.dumps(anchors)};"
                  f"location.replace(m[location.hash.slice(1)]||{json.dumps(to)});</script>\n")
    canon = SITE + (to.lstrip("/") if to != "./" else "")
    return f"""<!doctype html>
<html lang="en-GB"><head><meta charset="utf-8"><title>Jackson Brocklebank</title>
<meta name="robots" content="noindex">
{script}<meta http-equiv="refresh" content="0; url={to}"><link rel="canonical" href="{canon}">
<link rel="icon" href="{ICON}">
<style>html{{background:#fff;color:#0b0c10;font:18px system-ui;padding:24px}}a{{color:#1f3cff}}</style>
</head><body><a href="{to}">This page has moved.</a></body></html>
"""


def sync_pfas():
    """The hand written case study gets the same footer, head script and site.js as every other page."""
    import re
    f = ROOT / "work/pfas-coating/index.html"
    t = f.read_text()
    t = re.sub(r'<footer id="contact".*?</footer>', lambda m: footer_html(), t, count=1, flags=re.S)
    t = re.sub(r'<a class="brand".*?</a>', lambda m: nav_html("../../").split('\n')[2].strip(), t, count=1, flags=re.S)
    if 'assets/site.js' not in t:
        scripts = page("", "", "", "../../").split("<script>", 1)[1].split("</head>", 1)[0]
        t = t.replace("</head>", "<script>" + scripts + "</head>", 1)
    f.write_text(t)
    print("synced work/pfas-coating/index.html")


def write(rel, text):
    f = ROOT / rel
    f.parent.mkdir(parents=True, exist_ok=True)
    f.write_text(text)
    print("wrote", rel)


if __name__ == "__main__":
    write("index.html", home())
    write("websites/index.html", websites())
    write("research/index.html", research())
    write("engineering/index.html", engineering())
    for p in WEBSITES:
        write(f"websites/{p['slug']}/index.html", project_page(p, "web", WEBSITES, "websites"))
    for p in RESEARCH:
        if not p.get("href"):
            write(f"research/{p['slug']}/index.html", project_page(p, "res", RESEARCH, "research"))
    for p in ENGINEERING:
        write(f"engineering/{p['slug']}/index.html", project_page(p, "eng", ENGINEERING, "engineering"))
    for old, new in MOVED.items():
        write(f"{old}index.html", redirect("/" + new))
    write("404.html", not_found())
    write("experience.html", redirect("engineering/", OLD_ANCHORS))
    write("play.html", redirect("./"))
    sync_pfas()
