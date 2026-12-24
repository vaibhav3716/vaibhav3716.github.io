# vaibhav3716.github.io

Personal academic website of Vaibhav Yenare, served by GitHub Pages at
https://vaibhav3716.github.io/

Plain HTML, CSS and JavaScript. There is no build step: edit a file, push, and the site updates within a minute or two.

## Where things live

| What | File |
|---|---|
| Homepage introduction, About and section cards | `index.html` |
| Teaching discussion forum | `doubts.html`, `assets/js/doubts.js`, and the Worker source and migration in `forum-backend/` |
| Section pages | `research.html`, `projects.html`, `publications.html`, `teaching.html`, `outreach.html`, `blog.html`, `education.html`, `contact.html` |
| Homepage layout, card and section cover styles | `assets/css/site-sections.css` |
| Compatibility for bookmarked homepage section links | `assets/js/section-redirect.js` |
| Colours, fonts, layout | `assets/css/site.css` (colour tokens are at the top) |
| Theme chosen from day or night where the visitor is | `assets/js/daynight.js` |
| Live hero sky (over Mumbai, or the visitor's own location) | `assets/js/sky.js` |
| Star catalogue for the sky | `assets/data/sky-data.json` (from d3-celestial, BSD licence) |
| SED explorer, theme switch, scroll effects, page star field, blog feed | `assets/js/site.js` |
| Smooth scrolling | `assets/js/vendor/lenis.min.js` (Lenis, MIT licence, see `lenis-LICENSE.txt`) |
| Tool logos | `assets/img/logos/` (Simple Icons, CC0; Astropy logo CC BY-SA 3.0) |
| Portrait (square crop of the original photo, with room above the head) | `assets/img/portrait.jpg` and `assets/img/portrait.webp` |
| About: portrait with engraved orbiting planets | `assets/js/orbits.js` |
| Did you know? (fact flip cards, three at a time) | the `id="facts"` section in `outreach.html`, dealt by `assets/js/facts.js` |
| What's new in research (three new arXiv papers in plain words) | `assets/js/news.js`, fed daily by `scripts/update_arxiv.py` and `.github/workflows/research-feed.yml` |
| Paper figures | `assets/img/research/` |
| Stargazing photos | `assets/img/stargazing/` |
| Section backgrounds (ESA/Hubble, ESA/Webb) | `assets/img/andromeda-hst.webp`, `assets/img/esa/` |
| CV | `files/Vaibhav_Yenare_CV.pdf` |
| Course pages (notes and assignments, unit by unit; no answer keys) | `courses/special-relativity.html` (PDFs in `files/special-relativity/`), `courses/quantum-mechanics.html` (PDFs in `files/quantum-mechanics/`) and `courses/introduction-to-astronomy.html` (PDFs in `files/intro-astronomy/`), linked from the Teaching section |

## Common updates

- **New or updated lecture notes:** copy the PDF into the course's folder under `files/` and add or edit its `<li>` on the course page in `courses/` (number, title, pages). Never add answer keys, the instructor guide or the final assessment. The STR assignments are rebuilt from the LaTeX with the header reading "Special Theory of Relativity" (the official paper title also covers electronics, which the site leaves out).
- **New CV:** replace `files/Vaibhav_Yenare_CV.pdf`, keeping the same file name.
- **Paper submitted or published:** edit the two entries in `publications.html`,
  and the `paper-card` block in `research.html`. Add the arXiv or DOI link there.
- **Quotes:** each main page has one `page-quote` figure. Keep the quotation, attribution and source link together.
- **New stargazing photo:** convert it to WebP, put it in `assets/img/stargazing/`, and copy a `<figure class="g-item">` block.
- **New fact:** copy one `<article class="fact ...">` block in the `id="facts"` section in `outreach.html`. The class sets the colour:
  `fact-wd` white dwarfs, `fact-bin` binaries, `fact-sun` the Sun and stars, `fact-bh` neutron stars and black holes,
  `fact-cos` the Universe. Give the source, with a DOI link for papers. The cards are shuffled on every visit.
- **New blog post:** nothing to do. The Blog section loads the six newest posts from Blogger as cards
  (cover image, date, reading time, opening lines). The two cards written into `blog.html` are only a
  fallback for when Blogger can't be reached.
- **New figure:** export it to WebP (for example `magick figure.pdf -density 200 -resize 1600x figure.webp`),
  put it in `assets/img/research/`, and copy one of the `<figure class="fig">` blocks.

## The live sky

`sky.js` computes the sky from the visitor's clock: star positions from the catalogue, the Sun, Moon and
planets from orbital elements (checked against NASA JPL Horizons), and Earth's rotation. The J2000 catalogue is
precessed to the equinox of date when it loads. If the theme doesn't match the time of
day at home, the observer crosses to the exact opposite side of Earth, so the Sun, the clock and the daylight box are
always live. "Explore the sky" adds the Sun's paths by day: it faces the meridian so each one shows from sunrise to
sunset, with a dot for every hour from solar noon.
The latitude slider tilts the sky for another latitude and leaves the camera facing the same way. The brightness of the
sky always follows the real Sun there, whatever the theme: near the North Pole in December it is dark with stars all day, near
the South Pole the Sun never sets, and the caption and daylight box give the date that ends. Switching the theme at a chosen
latitude goes to the side of Earth where it is day or night, if there is one.
At a latitude where the Sun never rises or never sets, the day and night button shows a short notice with the date that ends.
The altitude of a star, planet, the Moon or a Sun path appears while the mouse is over it (on a touch screen, tap it).
The page always opens on Mumbai.
`landscape.js` draws the land and the camp. Everything stands on the horizon's own curve, so it pans, tilts and zooms with it,
and zooming in near the horizon keeps the camp in view. The season is an estimate from the latitude and the Sun's ecliptic
longitude (`climate()`): it sets the grass, snow, leaves, kinds of tree, clothing, and whether there is a parasol or a fire.
It is a smooth average for land near sea level, not a weather report. To preview another date, change the device's clock.
Shadows run away from the Sun as drawn and are as long as the object's height divided by the tangent of the Sun's altitude.
The dog in `landscape.js` lives in `playDog`. At night he sleeps on his mat by the tent. By day he works through `ROUTINE`: fetch, with
the ball thrown one way by her and the other way by him, being petted, catching treats, sniffing about and resting.
Hovering or tapping him, day or night, sends him into a happy routine; he has no lines.

`campfire.js` holds what the two people say to each other: about 270 short conversations, most of them about the sky and physics.
Hovering, tapping or focusing one of them starts a conversation, which then plays by itself, one line at a time. A tap skips to the next line,
and Escape stops it. An entry is `[who starts, condition, line, line, ...]`, and the two take turns. A condition keeps a line about the sky
for when it is true of the sky on screen. A line may end in marks: `*` makes the other one laugh, `^` makes both look up, and `>` makes the
speaker point at the star, planet or constellation named by `sees('...')` (those names are listed in `LANDMARKS` in `sky.js`).
Whatever a line names (`mentions()` in `campfire.js`) lights up in the sky for a few seconds while it is above the horizon: a ring, or the
lines of a constellation, drawn by `drawMarks` in `sky.js`. A new name also needs an entry in `LANDMARKS`. Moving the latitude lights up
Polaris or Sigma Octantis, whichever is up. If it is off the screen, a tag at the edge turns the view to it.
`reactions` holds what they say when the visitor switches day and night, keeps switching, or moves to another latitude, and at a real
sunrise or sunset.
The view stays still until a visitor presses "Explore the sky"; then they can drag to look around and click
objects to identify them. They can also choose to see the sky above their own location. The location never leaves their browser.
Every object's info card links to its Wikipedia article (stars, planets, the Sun and Moon, galaxies,
and constellations, whose cards open when their name is clicked). The article titles were checked against
the Wikipedia API and are stored in `assets/data/sky-data.json` (`wiki`, `conWiki`).
At night the classic constellation figures are drawn over the sky by default, with a "Hide constellation art"
button (a visitor's choice is remembered): Stellarium's
illustrations by Johan Meuris (Free Art License, see `assets/img/constellations/LICENSE.txt`), each stretched so
three anchor points land on their stars (`assets/data/constellation-art.json`). They load only once the
constellations are showing, so daytime visitors never download them.
In daytime a small box beside the Sun gives that place's sunrise and sunset and how much daylight is left
(on phones, where the Sun sits behind the caption, the same line appears in the caption).

## Day and night theme

`daynight.js` runs before the page is drawn. It computes the Sun's altitude in Mumbai and picks the paper theme
while the Sun is up and the dark theme after sunset. It switches by itself at sunrise
and sunset. If a visitor uses the theme switch, their choice holds until they close the tab.
Pressing "See the sky above you" uses the visitor's exact location: the theme turns to day or night
there (even over a theme they picked, spreading out from the button like the theme switch), and the
sky flies to their location along the great circle between the two places, turning as it goes.

## What's new in research

Every morning (01:30 UTC, 7 am in India) the GitHub Action in `.github/workflows/research-feed.yml` runs
`scripts/update_arxiv.py`. It fetches the newest astrophysics papers from the arXiv API, asks Claude to pick
three a curious non-scientist would enjoy and explain each in a few plain sentences, and saves them to
`arxiv.json` on a separate branch, `research-feed`. The page reads that file; `assets/data/arxiv.json` is
the fallback copy on the site itself.

The Action never commits to `main`, so pushing the site from your computer works exactly as before.

If arXiv's search API refuses the request (it sometimes throttles GitHub's shared servers), the script
uses arXiv's RSS feed instead. If neither answers, it keeps the current papers and ends with a warning
rather than failing. Any problem, such as arXiv being down, a rejected API key or credit running out, is
written as an annotation on the run, so it shows on the run page and in GitHub's email without signing in.

**One-time setup** (on github.com, in this repository):

1. Settings → Secrets and variables → Actions → New repository secret. Name `ANTHROPIC_API_KEY`, value: an
   API key from https://console.anthropic.com. Without it the papers still update daily, but show the opening
   lines of each abstract instead of plain-language summaries.
2. Actions tab → "What's new in research" → Run workflow, to fill it straight away instead of waiting a day.
3. Optional: a repository *variable* `CLAUDE_MODEL` to use a different Claude model. The default is Claude
   Sonnet 5 (`claude-sonnet-5`), set at the top of `scripts/update_arxiv.py`.

To try the script locally: `pip install anthropic`, then
`ANTHROPIC_API_KEY=... python3 scripts/update_arxiv.py --out /tmp/arxiv.json` (without a key it needs no install).

## Preview locally

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000.
