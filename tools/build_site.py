"""Writes every page of the site from the content below.

Run: python3 tools/build_site.py   (from the repo root)
The PFAS case study in work/pfas-coating/ is hand written and not touched here.
"""
from pathlib import Path
from html import escape

ROOT = Path(__file__).resolve().parent.parent
SITE = "https://jacksontigerb.github.io/personal-portfolio/"
EMAIL = "jacksontiger2004@icloud.com"
LINKEDIN = "https://www.linkedin.com/in/jacksontigerb"

# ---------------------------------------------------------------- content

HOOK_WORDS = ["PFAS free", "Carbon capture", "Flow batteries", "Websites",
              "Hydro power", "Solar boats", "Adventure"]

ENGINEERING = [
    dict(slug="pfas", href="../work/pfas-coating/", tag="MSc, UCL · Finisterre",
         title="PFAS free coating", img="pfas",
         line="No forever chemicals. 132 to 135° on cotton, level with Finisterre's own finish on their fabric (132°)."),
    dict(slug="curtin", tag="Curtin University, Perth · 2026",
         title="Carbon capture", img="curtin-grind",
         line="Made strontium orthosilicate and measured how it locks away CO₂.",
         lede="Ten weeks at Curtin as a visiting research associate, studying how a silicate takes up CO₂ in water. A model for carbon removal on mine sites.",
         facts=[("Where", "CAEMT, WASM, Curtin"), ("When", "Sep to Nov 2026"),
                ("Largest batch", "107 g, ground by hand"), ("Result", "Fully carbonated in 1 hour")],
         body=["I made Sr₂SiO₄ by solid state reaction, scaled it up forty times to 107 g, and checked each batch by XRD.",
               "In CO₂ saturated water it turned fully to strontium carbonate within an hour. The calcium version nearly did. Forsterite didn't react at all."],
         gallery=["curtin-mill", "curtin-powder", "curtin-furnace"]),
    dict(slug="redox", tag="BEng, Exeter · First", title="Flow batteries", img="redox",
         line="Five grid storage chemistries compared. Vanadium came out ahead.",
         lede="My BEng dissertation on redox flow batteries for storing wind and solar on the grid. Awarded a first.",
         facts=[("Chemistries", "5 compared"), ("Interviews", "3 with industry and research"),
                ("Grade", "First")],
         body=["Flow batteries keep energy in tanks and power in a separate stack, so each can be sized on its own. I compared zinc bromine, iron chromium, metal air, lithium based and vanadium.",
               "Vanadium won for grid scale: the electrolyte can't contaminate itself, and a stack lasts 10,000 to 20,000 deep cycles."]),
    dict(slug="hydro", tag="University build", title="£50 hydroturbine", img="hydro",
         line="Designed, built and tested in a stream. It lit a bulb.",
         lede="A hydroturbine designed and built for about £50, then tested in a stream. It made enough power to light a bulb."),
    dict(slug="solar", tag="University team build", title="Solar boat", img="solar",
         line="Designed, machined and raced in the Netherlands.",
         lede="A team solar powered boat. I worked on the CAD and the workshop fabrication. Drawing to water in eight months, then raced in the Netherlands."),
    dict(slug="bridge", tag="University team build", title="Balsa bridge", img="bridge",
         line="The only bridge in the group to hold under full load.",
         lede="My prototype collapsed when pushed sideways, so we added lateral bracing. On test day it carried a large radio controlled car, the only bridge in the group that held."),
    dict(slug="bikes", tag="Business · Since 16", title="Brocklebikes", img="bikes",
         line="A bike repair business I started at sixteen. 495+ bikes fixed.",
         lede="I started repairing bikes at sixteen and taught myself as I went. More than 495 bikes fixed, and a winter service run with my dad in 2026."),
    dict(slug="maze", tag="University build", title="Maze robot", img="maze",
         line="An Arduino robot that solved the maze on its own.",
         lede="Ultrasonic sensors, control logic and a lot of soldering, in a 3D printed shell we designed. It found its own way through the maze.",
         gallery=["maze-shell"]),
]

WEBSITES = [
    dict(slug="nzgreen", tag="Client · Live", title="nzgreen.tv", img="nzgreen",
         url="https://nzgreen.tv/",
         line="Site for Chris Kirkham, a director of photography who has filmed in 132 countries.",
         lede="A new site for Chris Kirkham, director of photography. Built for producers deciding who to hire.",
         facts=[("Client", "Chris Kirkham, NZ Greenroom"), ("Launched", "December 2026"),
                ("Built", "Custom WordPress theme")],
         body=["His showreel opens the site, full screen. The photography follows his own album, and live clocks show the time in six cities."],
         gallery=["nzgreen-photo", "nzgreen-phone"]),
    dict(slug="dwr", tag="Research · Live", title="Fluorine free DWR", img="dwr",
         url="https://jacksontigerb.github.io/fluorine-free-DWR/",
         line="The site for my MSc research, with interactive results.",
         lede="A site for my MSc research on PFAS free water repellent coatings. Results anyone can explore.",
         facts=[("Pages", "Project, results, wetting model"), ("Built", "Hand coded, interactive charts")],
         body=["Seven samples on two fabrics, tracked through washing and abrasion. A wetting model explains why contact angle alone isn't enough."],
         gallery=["dwr-results", "dwr-phone"]),
]

ABOUT_PICS = [("ski", "Skiing off piste"), ("dolomites", "A lake in the Dolomites"),
              ("climbing", "Climbing"), ("surf", "Surfing"),
              ("senegal", "A fishing boat in Senegal"), ("marathon", "Running a marathon")]

# ---------------------------------------------------------------- template

FONT = "https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@100..125,400..900&display=swap"


def page(title, desc, body, depth, nav="", path=""):
    up = "../" * depth
    cur = lambda n: ' aria-current="page"' if n == nav else ""
    return f"""<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{escape(title)}</title>
<meta name="description" content="{escape(desc)}">
<meta name="theme-color" content="#0e0e0e">
<link rel="canonical" href="{SITE}{path}">
<meta property="og:title" content="{escape(title)}">
<meta property="og:description" content="{escape(desc)}">
<meta property="og:image" content="{SITE}assets/img/nzgreen-reel-1600.webp">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'><rect width='64' height='64' fill='%230e0e0e'/><text x='32' y='45' text-anchor='middle' font-family='Arial Black,Arial' font-weight='900' font-size='30' fill='%23ff5b1f'>JB</text></svg>">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="{FONT}">
<link rel="stylesheet" href="{up}assets/site.css">
<script src="{up}assets/site.js" defer></script>
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="nav"><div class="wrap">
  <a class="brand" href="{up or './'}" aria-label="Jackson Brocklebank, home">JB<span>.</span></a>
  <nav aria-label="Main"><ul>
    <li><a href="{up}websites/"{cur('web')}>Websites</a></li>
    <li><a href="{up}engineering/"{cur('eng')}>Engineering</a></li>
    <li><a href="#contact">Contact</a></li>
  </ul></nav>
</div></header>
<main id="main">
{body}
</main>
<footer id="contact"><div class="wrap">
  <p class="wide big"><a href="mailto:{EMAIL}">Get in touch<span class="accent arrow" aria-hidden="true"> →</span></a></p>
  <div class="links">
    <a href="mailto:{EMAIL}">{EMAIL}</a>
    <a href="{LINKEDIN}" rel="me">LinkedIn</a>
    <a href="https://github.com/jacksontigerb">GitHub</a>
  </div>
</div></footer>
</body>
</html>
"""


def pic(name, alt, up, sizes="(max-width: 800px) 100vw, 50vw", cls="", eager=False):
    load = 'fetchpriority="high"' if eager else 'loading="lazy"'
    return (f'<img src="{up}assets/img/{name}-800.webp" '
            f'srcset="{up}assets/img/{name}-800.webp 800w, {up}assets/img/{name}-1600.webp 1600w" '
            f'sizes="{sizes}" alt="{escape(alt)}" {load} decoding="async"{cls}>')


def tile(p, up):
    href = p.get("href") or f"{p['slug']}/"
    return f"""<a class="tile reveal" href="{href}">
  <div class="pic">{pic(p['img'], '', up, '(max-width: 700px) 100vw, 33vw')}</div>
  <div class="txt"><span class="tag">{p['tag']}</span><h3 class="wide">{p['title']}</h3><p>{p['line']}</p></div>
</a>"""


def project_page(p, section, items, label):
    up = "../../"
    facts = "".join(f"<div><dt>{k}</dt><dd>{v}</dd></div>" for k, v in p.get("facts", []))
    facts = f'<dl class="facts reveal">{facts}</dl>' if facts else ""
    body = "".join(f"<p>{t}</p>" for t in p.get("body", []))
    body = f'<div class="body reveal">{body}</div>' if body else ""
    gal = ""
    if p.get("gallery"):
        figs = "".join(
            f'<figure class="{"phone" if n.endswith("phone") else ""}">{pic(n, "", up)}</figure>'
            for n in p["gallery"])
        gal = f'<div class="gallery reveal">{figs}</div>'
    visit = (f'<div class="btns"><a class="btn solid" href="{p["url"]}">Visit {p["title"]} '
             f'<span class="arrow" aria-hidden="true">→</span></a></div>') if p.get("url") else ""
    # next project in the same path
    own = [x for x in items if not x.get("href")]
    i = own.index(p)
    nxt = own[(i + 1) % len(own)]
    html = f"""<div class="wrap">
  <div class="p-head">
    <span class="tag">{p['tag']}</span>
    <h1 class="wide">{p['title']}</h1>
    <p class="lede">{p.get('lede', p['line'])}</p>
    {visit}
  </div>
  {pic(p['img'], '', up, '100vw', ' class="hero-img"', eager=True)}
  {facts}
  {body}
  {gal}
  <nav class="next" aria-label="More projects">
    <a href="../">← All {label}</a>
    <a href="../{nxt['slug']}/">Next: {nxt['title']} →</a>
  </nav>
</div>"""
    return page(f"{p['title']} · Jackson Brocklebank", p.get("lede", p["line"]), html, 2,
                nav=section, path=f"{'websites' if section == 'web' else 'engineering'}/{p['slug']}/")


# ---------------------------------------------------------------- pages

def home():
    up = ""
    words = "".join(f"<span>{w}</span>" for w in HOOK_WORDS)
    strip = "".join(pic(n, a, up, "(max-width: 800px) 33vw, 16vw") for n, a in ABOUT_PICS)
    html = f"""<section class="hook"><div class="wrap">
  <h1 class="wide name"><span class="line"><span>Jackson</span></span><span class="line"><span>Brocklebank</span></span>
    <span class="sr">. Projects: {", ".join(HOOK_WORDS)}.</span></h1>
  <p class="wide rotator" aria-hidden="true">{words}</p>
  <p class="lede">Materials engineer and web designer. MSc, UCL. Free from May 2027.</p>
</div></section>

<section aria-label="Choose a path" style="padding-top:0"><div class="wrap doors">
  <a class="door reveal" href="websites/">{pic('nzgreen-reel', '', up)}
    <div class="label"><h2 class="wide">Websites <span class="arrow" aria-hidden="true">→</span></h2><p>Sites for filmmakers and research.</p></div></a>
  <a class="door reveal" href="engineering/">{pic('curtin-grind', '', up)}
    <div class="label"><h2 class="wide">Engineering <span class="arrow" aria-hidden="true">→</span></h2><p>Coatings, carbon capture, batteries, builds.</p></div></a>
</div></section>

<section style="padding-top:0"><div class="wrap reveal">
  <h2 class="wide">Outside</h2>
  <p class="lede" style="margin-top:20px">This winter I'm on a ski season in Hakuba. I climb, surf and run whenever I can.</p>
  <div class="strip">{strip}</div>
</div></section>"""
    return page("Jackson Brocklebank · Engineering and websites",
                "Materials engineer and web designer. PFAS free coatings, carbon capture, flow batteries and websites.",
                html, 0)


def websites():
    up = "../"
    cases = "".join(f"""<a class="case reveal" href="{p['slug']}/">
  <div class="pic">{pic(p['img'], '', up, '(max-width: 800px) 100vw, 60vw')}</div>
  <div class="txt"><span class="tag accent" style="font-weight:700;font-size:14px">{p['tag']}</span><h3 class="wide" style="font-size:clamp(26px,3vw,44px)">{p['title']}</h3><p>{p['line']}</p></div>
</a>""" for p in WEBSITES)
    html = f"""<div class="wrap">
  <div class="p-head"><h1 class="wide">Websites</h1>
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
    return page("Websites · Jackson Brocklebank", "Websites built by Jackson Brocklebank.", html, 1,
                nav="web", path="websites/")


def engineering():
    up = "../"
    tiles = "".join(tile(p, up) for p in ENGINEERING)
    html = f"""<div class="wrap">
  <div class="p-head"><h1 class="wide">Engineering</h1>
    <p class="lede">MSc Advanced Materials Science, UCL (Distinction). BEng Renewable Energy, Exeter. Free from May 2027, CV on request.</p>
    <div class="btns"><a class="btn solid" href="mailto:{EMAIL}?subject=CV%20request">Ask for my CV <span class="arrow" aria-hidden="true">→</span></a><a class="btn" href="{LINKEDIN}">LinkedIn</a></div></div>
  <div class="tiles">{tiles}</div>
</div>"""
    return page("Engineering · Jackson Brocklebank",
                "Materials and energy engineering: PFAS free coatings, carbon capture, flow batteries and builds.",
                html, 1, nav="eng", path="engineering/")


def redirect(to):
    return f"""<!doctype html>
<html lang="en-GB"><head><meta charset="utf-8"><title>Moved</title>
<meta http-equiv="refresh" content="0; url={to}"><link rel="canonical" href="{SITE}{to}">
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
    write("experience.html", redirect("engineering/"))
    write("play.html", redirect("./"))
