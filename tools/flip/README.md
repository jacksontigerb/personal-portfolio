# The backflip on the home page

The film photo is split in two: `assets/img/dolomites-bg.webp` (the jump painted out) and
`assets/img/dolomites-me.webp` (him alone, cut to his box, which sits at 430, 384 in the photo's 1600 x 1080
pixels). When the page scrolls, the cutout hands over to `assets/img/flip-sheet.webp`, the rest of the same flip
filmed on a phone (a different jump), cut out, turned and graded to match the film. He carries on out past the
name and into the lake, and where he goes in, `assets/img/splash-sheet.webp` plays: the splash from that phone
video. `tools/flip.json` and `tools/splash.json` hold the numbers `site.js` needs; where he goes in is `--ex`
in `site.css` and the water line is `WATER_Y` in `build_site.py`.

To make it again, in a scratch folder `W` (the video and the frames stay out of the repo):

1. Frames, upright: `ffmpeg -i IMG_9673.MOV -vf transpose=2 -q:v 2 W/vid/f/%03d.jpg`
2. Cut him out of frames 30 to 66 with Apple Vision: `swiftc -O lift.swift -o lift`, then
   `./lift W/vid/f/038.jpg W/vid/cut/038.png 1100 200 800 800` for each frame (a few return "none": skip them).
3. The film photo, from `W/flip`: `python cut.py dolomites-1600.webp` writes `jumper-full.png` and `bg.png`;
   save `bg.png` as the background webp, and `jumper-full.png` cropped to his box (430, 384, 188 x 136) as
   `dolomites-me.webp`.
4. `python sprites.py W assets/img` writes the sheet and `flip.json`. Video frame 38 fits the film's
   silhouette best (scale 0.78, turned 2.5 degrees), so the sheet runs from frame 38 to 62.
5. `python unyellow.py assets/img/flip-sheet.webp out.webp view.jpg`: in the sun his feet and hands came out
   yellow on the phone; this brings them back to his skin tone. Save `out.webp` over the sheet.
6. `python sheetmeta.py assets/img/flip-sheet.webp tools/flip.json` measures each frame's top, bottom and
   lowest point.
7. Checked in the browser at 1440 x 900, frame 0 sat 1.1 px right of and 1.35 px below the film cutout, so
   `film_x` and `film_y` were nudged by -0.076 and -0.139.

The splash, from the same video, with the scripts in `tools/splash/`:

1. `python track.py W`: the camera tilts to follow him down; this tracks it on the rock face (frames 30 to 113).
2. `python cut.py W`: the spray is what is white now and was not in a clean plate of the same water (frames 34
   to 44, moved to each frame's view). Cut in a window that follows the camera.
3. `python clean.py W`: drops what was there before he went in (the far shore), thin glints on the water and
   loose crumbs.
4. `python pack.py W assets/img/splash-sheet.webp tools/splash.json 1.0`: 30 frames from 63 to 111 (every frame
   for the burst, then every 2nd, then every 3rd), graded to the film's warm white, with grain, and each
   frame's start time.

The trees: `python trees.py` writes `assets/img/dolomites-trees.webp`, a mask of the tree tops on the right of
the photo. `.trees` in `site.css` lays the photo and the scrim over the name again through it, so the end of
Brocklebank's k sits behind the trees.

Python needs numpy, pillow and opencv-python-headless (`uv run --with ...`; `trees.py` needs scipy too). Then run
`tools/build_site.py`.
