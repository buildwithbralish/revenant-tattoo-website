# Revenant Tattoo website

New website for Revenant Tattoo Gallery, 114 S. Main St., Huntersville, NC.

It is a plain static site with no build step. Open `index.html` in a browser, or upload the folder to any web host.

- `index.html`: all the words, links and artist listings
- `style.css`: colors, type and layout
- `script.js`: the style filter and the photo viewer
- `images/`, `fonts/`: photos and self-hosted fonts

To add an artist, copy an `<article class="artist">` block in `index.html`. Its `data-styles` list must match the filter button names, separated by `|`.

Artist words and photos come from the shop's previous site, revenanttattoo.simdif.com.
