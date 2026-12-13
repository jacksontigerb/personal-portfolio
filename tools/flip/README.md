# The backflip on the home page

The film photo is split in two: `assets/img/dolomites-bg.webp` (the jump painted out) and
`assets/img/dolomites-jumper.webp` (him alone, same 1600 x 1080 frame). When the page scrolls, the cutout hands
over to `assets/img/flip-sheet.webp`, the rest of the same flip filmed on a phone (a different jump), cut out,
turned and graded to match the film. `tools/flip.json` holds the numbers `site.js` needs.

To make it again, in a scratch folder `W` (the video and the frames stay out of the repo):

1. Frames, upright: `ffmpeg -i IMG_9673.MOV -vf transpose=2 -q:v 2 W/vid/f/%03d.jpg`
2. Cut him out of frames 30 to 66 with Apple Vision: `swiftc -O lift.swift -o lift`, then
   `./lift W/vid/f/038.jpg W/vid/cut/038.png 1100 200 800 800` for each frame (a few return "none": skip them).
3. The film photo, from `W/flip`: `python cut.py dolomites-1600.webp` writes `jumper-full.png` and `bg.png`;
   save them as the two webp files above.
4. `python sprites.py W assets/img` writes the sheet and `flip.json`. Video frame 38 fits the film's
   silhouette best (scale 0.78, turned 2.5 degrees), so the sheet runs from frame 38 to 62.
5. `python sheetmeta.py assets/img/flip-sheet.webp tools/flip.json` measures each frame's top, bottom and
   lowest point (where the rings start).
6. Checked in the browser at 1440 x 900, frame 0 sat 1.1 px right of and 1.35 px below the film cutout, so
   `film_x` and `film_y` were nudged by -0.076 and -0.139.

Python needs numpy, pillow and opencv-python-headless (`uv run --with ...`). Then run `tools/build_site.py`.
