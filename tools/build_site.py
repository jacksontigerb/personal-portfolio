"""Writes every page of the site from the content below.

Run from the repo root:  python3 tools/build_site.py
The PFAS case study in work/pfas-coating/ is written by hand and not touched here.
Share images in assets/og/ come from tools/make_og.py (run it after changing a hero image).
"""
import json
from pathlib import Path
from html import escape

ROOT = Path(__file__).resolve().parent.parent
SITE = "https://jacksontigerb.github.io/personal-portfolio/"
EMAIL = "jacksontiger2004@icloud.com"
LINKEDIN = "https://www.linkedin.com/in/jacksontigerb"
GITHUB = "https://github.com/jacksontigerb"

# Width of each capital in the heading face (Archivo, 125% wide, weight 900), in ems.
# Measured in the browser; used to size each project title so its longest word fits.
ADV = {'0': .801, '1': .721, '2': .799, '3': .803, '4': .809, '5': .803, '6': .805, '7': .745,
       '8': .818, '9': .805, 'A': .944, 'B': .92, 'C': .929, 'D': .923, 'E': .85, 'F': .797,
       'G': 1.002, 'H': .999, 'I': .385, 'J': .754, 'K': .978, 'L': .776, 'M': 1.168, 'N': .997,
       'O': .998, 'P': .855, 'Q': .998, 'R': .933, 'S': .872, 'T': .867, 'U': .979, 'V': .928,
       'W': 1.22, 'X': .951, 'Y': .956, 'Z': .867, '£': .789, '.': .371, ',': .371, ':': .361}


def fit(title):
    """Em width of the longest word in a heading, with a little room to spare."""
    return round(max(sum(ADV.get(c, .95) for c in w) for w in title.upper().split()) * 1.03, 2)


# ---------------------------------------------------------------- content

HOOK_WORDS = ["PFAS free", "Carbon capture", "Flow batteries", "Websites",
              "Hydro power", "Solar boats", "Adventure"]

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
}

ENGINEERING = [
    dict(slug="pfas", href="../work/pfas-coating/", title="PFAS free coating", img="pfas",
         line="My MSc at UCL, with Finisterre. 132 to 135° on cotton, matching Finisterre's own finish on their fabric (132°)."),
    dict(slug="curtin", title="Carbon capture", img="curtin-grind",
         line="Made strontium orthosilicate at Curtin University, Perth, and measured how it locks away CO₂.",
         lede="Ten weeks at Curtin University in Perth as a visiting research associate, studying how a silicate takes up CO₂ in water. A model for carbon removal on mine sites.",
         facts=[("Where", "CAEMT, WASM, Curtin"), ("When", "Sep to Nov 2026"),
                ("Largest batch", "107 g, ground by hand"), ("Result", "Fully carbonated in 1 hour")],
         body=["I made Sr₂SiO₄ by solid state reaction, scaled it up forty times to 107 g, and checked each batch by XRD.",
               "In CO₂ saturated water it turned fully to strontium carbonate within an hour. The calcium version nearly did. Forsterite didn't react at all."],
         gallery=["curtin-mill", "curtin-powder", "curtin-furnace"]),
    dict(slug="redox", title="Flow batteries", img="redox", bg="#253e5d",
         line="My BEng dissertation, graded a first. Five grid storage chemistries compared, and vanadium came out ahead.",
         lede="My BEng dissertation at Exeter, on redox flow batteries for storing wind and solar on the grid. Graded a first.",
         facts=[("Chemistries", "5 compared"), ("Interviews", "3, industry and research"),
                ("Grade", "First")],
         body=["Flow batteries keep energy in tanks and power in a separate stack, so each can be sized on its own. I compared zinc bromine, iron chromium, metal air, lithium based and vanadium.",
               "Vanadium won for grid scale: the electrolyte can't contaminate itself, and a stack lasts 10,000 to 20,000 deep cycles."]),
    dict(slug="hydro", title="£50 hydroturbine", img="hydro",
         line="Built at Exeter for about £50 and tested in a stream. It lit a bulb.",
         lede="A hydroturbine built at Exeter for about £50, then tested in a stream. It made enough power to light a bulb."),
    dict(slug="solar", title="Solar boat", img="solar",
         line="An Exeter team build, designed, machined and raced in the Netherlands.",
         lede="A solar powered boat built by a team at Exeter. I worked on the CAD and the workshop fabrication. Drawing to water in eight months, then raced in the Netherlands."),
    dict(slug="bridge", title="Balsa bridge", img="bridge",
         line="The only bridge in our Exeter group to hold under full load.",
         lede="A team balsa bridge at Exeter. My prototype collapsed when pushed sideways, so we added lateral bracing. On test day it carried a large radio controlled car, the only bridge in the group that held."),
    dict(slug="bikes", title="Brocklebikes", img="bikes",
         line="A bike repair business I started at sixteen. 495+ bikes fixed.",
         lede="I started repairing bikes at sixteen and taught myself as I went. More than 495 bikes fixed, and a winter service run with my dad in 2026."),
    dict(slug="maze", title="Maze robot", img="maze",
         line="An Arduino robot we built at Exeter. It solved the maze on its own.",
         lede="Built at Exeter with ultrasonic sensors, control logic and a lot of soldering, in a 3D printed shell we designed. It found its own way through the maze.",
         gallery=["maze-shell"]),
]

WEBSITES = [
    dict(slug="nzgreen", title="nzgreen.tv", img="nzgreen", url="https://nzgreen.tv/",
         line="Site for Chris Kirkham, a director of photography who has filmed in 132 countries.",
         lede="A new site for Chris Kirkham, director of photography. Built for producers deciding who to hire.",
         facts=[("Client", "Chris Kirkham, NZ Greenroom"), ("Launched", "December 2026"),
                ("Built", "Custom WordPress theme")],
         body=["His showreel opens the site, full screen. The photography follows his own album, and live clocks show the time in six cities."],
         gallery=["nzgreen-photo", "nzgreen-phone"]),
    dict(slug="dwr", title="Fluorine free DWR", img="dwr",
         url="https://jacksontigerb.github.io/fluorine-free-DWR/",
         line="The site for my MSc research, with interactive results.",
         lede="A site for my MSc research on PFAS free water repellent coatings. Results anyone can explore.",
         facts=[("Pages", "Project, results, wetting model"), ("Built", "Hand coded, interactive charts")],
         body=["Seven samples on two fabrics, tracked through washing and abrasion. A wetting model explains why contact angle alone isn't enough."],
         gallery=["dwr-results", "dwr-phone"]),
]

DEGREES = [("MSc Advanced Materials Science", "UCL, Distinction"),
           ("BEng Renewable Energy Engineering", "Exeter, 2:1 with a first class dissertation")]

ABOUT_PICS = [("ski", "On the slopes"),
              ("dolomites", "Mid backflip off a rock into an alpine lake in the Dolomites"),
              ("climbing", "Bouldering up a sandstone outcrop"),
              ("surf", "Surfing, carving off the top of a wave"),
              ("senegal", "On a boat in Senegal, the city across the water"),
              ("marathon", "Friends at the London Marathon finish holding GO TIGGY signs")]

# Old addresses on experience.html, sent to where that work lives now.
OLD_ANCHORS = {"p-pfas": "work/pfas-coating/", "p-curtin": "engineering/curtin/",
               "p-redox": "engineering/redox/", "p-hydro": "engineering/hydro/",
               "p-solar": "engineering/solar/", "p-bridge": "engineering/bridge/",
               "p-bikes": "engineering/bikes/", "p-maze": "engineering/maze/",
               "p-site": "websites/", "contact": "./#contact"}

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


def contain(p):
    return f"object-fit:contain;background:{p['bg']}" if p.get("bg") else ""

# ---------------------------------------------------------------- template

FONT = "https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@100..125,400..900&display=swap"
ICON = ("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'><rect width='64' height='64' "
        "fill='%230e0e0e'/><text x='32' y='45' text-anchor='middle' font-family='Arial Black,Arial' font-weight='900' "
        "font-size='30' fill='%236ec8ff'>JB</text></svg>")


# Preview switcher for the design options. Only acts on localhost. Remove once an option is chosen.
PREVIEW = ("<link rel=\"stylesheet\" href=\"{up}assets/fx.css\">\n<script src=\"{up}assets/fx.js\" defer></script>\n"
           "<script>if(/^(localhost|127\\.0\\.0\\.1)$/.test(location.hostname))try{{var q=new URLSearchParams(location.search).get('fx');"
           "if(q!==null)localStorage.fx=q.split(',').join(' ');(localStorage.fx||'').split(' ').forEach(function(c){{c&&"
           "document.documentElement.classList.add('fx-'+c)}})}}catch(e){{}}</script>")


def nav_html(up, nav=""):
    cur = lambda n: ' aria-current="page"' if n == nav else ""
    return f"""<a class="skip" href="#main">Skip to content</a>
<header class="nav"><div class="wrap">
  <a class="brand" href="{up or './'}" aria-label="Jackson Brocklebank, home">JB<span>.</span></a>
  <nav aria-label="Main"><ul>
    <li><a href="{up}websites/"{cur('web')}>Websites</a></li>
    <li><a href="{up}engineering/"{cur('eng')}>Engineering</a></li>
    <li><a href="#contact">Contact</a></li>
  </ul></nav>
</div></header>"""


def footer_html():
    return f"""<footer id="contact"><div class="wrap">
  <p class="wide big"><a href="mailto:{EMAIL}">Get in touch <span class="accent arrow" aria-hidden="true">→</span></a></p>
  <div class="links">
    <a href="mailto:{EMAIL}">{EMAIL}</a>
    <a href="{LINKEDIN}" rel="me">LinkedIn</a>
    <a href="{GITHUB}" rel="me">GitHub</a>
  </div>
</div></footer>"""


def page(title, desc, body, up, nav="", path="", og="home", extra_head=""):
    return f"""<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{escape(title)}</title>
<meta name="description" content="{escape(desc)}">
<meta name="theme-color" content="#0e0e0e">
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
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="{FONT}">
<link rel="stylesheet" href="{up}assets/site.css">
<script src="{up}assets/site.js" defer></script>{extra_head}
{PREVIEW.format(up=up)}
</head>
<body>
{nav_html(up, nav)}
<main id="main">
{body}
</main>
{footer_html()}
</body>
</html>
"""


def tile(p, up):
    own = not p.get("href")
    img = pic(p['img'], '', up, '(min-width: 1200px) 25vw, (min-width: 560px) 50vw, 100vw',
              vt=f"vt-{p['slug']}" if own else "", style=contain(p))
    return f"""<a class="tile reveal" href="{p.get('href') or p['slug'] + '/'}">
  <div class="pic">{img}</div>
  <div class="txt"><h2 class="wide">{p['title']}</h2><p>{p['line']}</p></div>
</a>"""


def project_page(p, section, items, label):
    up = "../../"
    facts = "".join(f"<div><dt>{k}</dt><dd>{v}</dd></div>" for k, v in p.get("facts", []))
    facts = f'<dl class="facts reveal">{facts}</dl>' if facts else ""
    body = "".join(f"<p>{t}</p>" for t in p.get("body", []))
    body = f'<div class="body reveal">{body}</div>' if body else ""
    gal = ""
    if p.get("gallery"):
        figs = ""
        for n in p["gallery"]:
            cls = ' class="phone"' if n.endswith("phone") else ""
            figs += f'<figure{cls}>{pic(n, ALTS[n], up, "(max-width: 800px) 100vw, 50vw")}</figure>'
        gal = f'<div class="gallery reveal">{figs}</div>'
    visit = (f'<div class="btns"><a class="btn solid" href="{p["url"]}">Visit {p["title"]} '
             f'<span class="arrow" aria-hidden="true">→</span></a></div>') if p.get("url") else ""
    own = [x for x in items if not x.get("href")]
    nxt = own[(own.index(p) + 1) % len(own)]
    folder = "websites" if section == "web" else "engineering"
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
    return page(f"{p['title']} · Jackson Brocklebank", p.get("lede", p["line"]), html, up,
                nav=section, path=f"{folder}/{p['slug']}/", og=p["slug"])

# ---------------------------------------------------------------- pages

def home():
    up = ""
    words = "".join(f"<span>{w}</span>" for w in HOOK_WORDS)
    strip = "".join(pic(n, a, up, "(max-width: 800px) 33vw, 16vw") for n, a in ABOUT_PICS)
    person = json.dumps({
        "@context": "https://schema.org", "@type": "Person", "name": "Jackson Brocklebank", "url": SITE,
        "jobTitle": "Materials engineer",
        "alumniOf": [{"@type": "CollegeOrUniversity", "name": "University College London"},
                     {"@type": "CollegeOrUniversity", "name": "University of Exeter"}],
        "sameAs": [LINKEDIN, GITHUB]}, ensure_ascii=False)
    web_door = pic('nzgreen-reel', '', up, '(max-width: 800px) 100vw, 50vw')
    eng_door = pic('curtin-grind', '', up, '(max-width: 800px) 100vw, 50vw')
    html = f"""<section class="hook"><div class="wrap">
  <h1 class="wide name"><span class="line"><span>Jackson</span></span><span class="line"><span>Brocklebank</span></span>
    <span class="sr">. Projects: {", ".join(HOOK_WORDS)}.</span></h1>
  <p class="wide rotator" aria-hidden="true">{words}</p>
  <p class="lede">Renewable energy engineering at Exeter, then materials science at UCL. I work where the two meet, on the material side of the climate problem.</p>
</div></section>

<section class="doors-sec" aria-label="Choose a path"><div class="wrap doors">
  <a class="door reveal" href="websites/">{web_door}
    <div class="label"><h2 class="wide">Websites <span class="arrow" aria-hidden="true">→</span></h2><p>Sites for filmmakers and research.</p></div></a>
  <a class="door reveal" href="engineering/">{eng_door}
    <div class="label"><h2 class="wide">Engineering <span class="arrow" aria-hidden="true">→</span></h2><p>Coatings, carbon capture, batteries, builds.</p></div></a>
</div></section>

<section class="outside"><div class="wrap reveal">
  <h2 class="wide">Outside</h2>
  <p class="lede">This winter I'm on a ski season in Hakuba. I climb, surf and run whenever I can.</p>
  <div class="strip">{strip}</div>
</div></section>"""
    return page("Jackson Brocklebank · Engineering and websites",
                "Materials engineer and web designer. PFAS free coatings, carbon capture, flow batteries and websites.",
                html, up, extra_head=f'\n<script type="application/ld+json">{person}</script>')


def websites():
    up = "../"
    cases = ""
    for p in WEBSITES:
        img = pic(p['img'], '', up, '(max-width: 800px) 100vw, 60vw', vt=f"vt-{p['slug']}")
        cases += f"""<a class="case reveal" href="{p['slug']}/">
  <div class="pic">{img}</div>
  <div class="txt"><h2 class="wide">{p['title']}</h2><p>{p['line']}</p></div>
</a>"""
    html = f"""<div class="wrap">
  <div class="p-head"><h1 class="wide" style="--fit:{fit('Websites')}">Websites</h1>
    <p class="lede">Fast, hand built sites that put the work first.</p></div>
  <div class="cases">{cases}</div>
</div>
<section><div class="wrap reveal">
  <h2 class="wide">How it works</h2>
  <ol class="steps">
    <li><h3 class="wide">Chat</h3><p>What the site is for and who it's for.</p></li>
    <li><h3 class="wide">Draft</h3><p>A full design to react to.</p></li>
    <li><h3 class="wide">Launch</h3><p>Built, tested and live.</p></li>
  </ol>
  <div class="btns"><a class="btn solid" href="mailto:{EMAIL}?subject=Website">Email me about a site <span class="arrow" aria-hidden="true">→</span></a></div>
</div></section>"""
    return page("Websites · Jackson Brocklebank", "Websites built by Jackson Brocklebank.", html, up,
                nav="web", path="websites/")


def engineering():
    up = "../"
    tiles = "".join(tile(p, up) for p in ENGINEERING)
    degrees = "".join(f"<li><strong>{d}</strong><span>{g}</span></li>" for d, g in DEGREES)
    html = f"""<div class="wrap">
  <div class="p-head"><h1 class="wide" style="--fit:{fit('Engineering')}">Engineering</h1>
    <ul class="degrees">{degrees}</ul>
    <p class="lede">Free from May 2027. CV on request.</p>
    <div class="btns"><a class="btn solid" href="mailto:{EMAIL}?subject=CV%20request">Ask for my CV <span class="arrow" aria-hidden="true">→</span></a><a class="btn" href="{LINKEDIN}">LinkedIn</a></div></div>
  <div class="tiles">{tiles}</div>
</div>"""
    return page("Engineering · Jackson Brocklebank",
                "MSc Advanced Materials Science, UCL (Distinction). BEng Renewable Energy Engineering, Exeter. PFAS free coatings, carbon capture, flow batteries and builds.",
                html, up, nav="eng", path="engineering/")


def not_found():
    up = "/personal-portfolio/"
    html = f"""<div class="wrap"><div class="p-head">
  <h1 class="wide" style="--fit:{fit('Not found')}">Not found</h1>
  <p class="lede">That page doesn't exist, or it moved in the redesign.</p>
  <div class="btns"><a class="btn solid" href="{up}">Home</a><a class="btn" href="{up}engineering/">Engineering</a><a class="btn" href="{up}websites/">Websites</a></div>
</div></div>"""
    return page("Not found · Jackson Brocklebank", "Page not found.", html, up, path="404.html")


def redirect(to, anchors=None):
    script = ""
    if anchors:
        script = (f"<script>var m={json.dumps(anchors)};"
                  f"location.replace(m[location.hash.slice(1)]||{json.dumps(to)});</script>\n")
    canon = SITE + (to if to != "./" else "")
    return f"""<!doctype html>
<html lang="en-GB"><head><meta charset="utf-8"><title>Jackson Brocklebank</title>
<meta name="robots" content="noindex">
{script}<meta http-equiv="refresh" content="0; url={to}"><link rel="canonical" href="{canon}">
<link rel="icon" href="{ICON}">
<style>html{{background:#0e0e0e;color:#f2efe8;font:18px system-ui;padding:24px}}a{{color:#6ec8ff}}</style>
</head><body><a href="{to}">This page has moved.</a></body></html>
"""


def write(rel, text):
    f = ROOT / rel
    f.parent.mkdir(parents=True, exist_ok=True)
    f.write_text(text)
    print("wrote", rel)


if __name__ == "__main__":
    write("index.html", home())
    write("websites/index.html", websites())
    write("engineering/index.html", engineering())
    for p in WEBSITES:
        write(f"websites/{p['slug']}/index.html", project_page(p, "web", WEBSITES, "websites"))
    for p in ENGINEERING:
        if not p.get("href"):
            write(f"engineering/{p['slug']}/index.html", project_page(p, "eng", ENGINEERING, "engineering"))
    write("404.html", not_found())
    write("experience.html", redirect("engineering/", OLD_ANCHORS))
    write("play.html", redirect("./"))
