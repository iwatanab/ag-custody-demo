# Third-party notices

## Bluesky Social app (design system and layout code)

Files that say "Ported from Bluesky's …" or "After Bluesky's …" adapt source
code from [bluesky-social/social-app](https://github.com/bluesky-social/social-app),
published under the MIT licence:

```
Copyright 2023–2026 Bluesky Social PBC

Permission is hereby granted, free of charge, to any person obtaining a copy of
this software and associated documentation files (the "Software"), to deal in
the Software without restriction, including without limitation the rights to
use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of
the Software, and to permit persons to whom the Software is furnished to do so,
subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS
FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR
COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER
IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN
CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
```

The tokens, palettes, themes and atoms come from the published
[`@bsky.app/alf`](https://www.npmjs.com/package/@bsky.app/alf) package (MIT).

What this app does **not** take from Bluesky, following Bluesky's
[ASSETS.md](https://github.com/bluesky-social/social-app/blob/main/ASSETS.md):

- the UI icon glyphs in `assets/icons/ui/`, which Bluesky licenses from
  Iconists and cannot pass on. This app uses Lucide icons instead (below);
- Bluesky's name, logo, butterfly mark, app icons, default avatar or any other
  brand asset;
- the commissioned illustrations and other product imagery.

## Inter

`assets/fonts/inter/` and `public/fonts/`: Inter, copyright 2016 The Inter
Project Authors (https://github.com/rsms/inter), licensed under the SIL Open
Font License 1.1. The licence is in `assets/fonts/inter/OFL.txt`.

## Lucide

Icons from [lucide-react-native](https://lucide.dev), ISC licence, copyright
Lucide Contributors (and, for icons derived from Feather, Cole Bemis).

## Hypercerts lexicons

`src/lexicon/lexicons.json` is generated from
[`@hypercerts-org/lexicon`](https://www.npmjs.com/package/@hypercerts-org/lexicon)
2.1.0, dual-licensed MIT and Apache-2.0.

## Demo pictures

`demo/images/source/`: five photographs supplied by the project's owner
for the demo, two portraits, a cornfield, a soybean field and a strip-till
rig at work, with their metadata removed. Ken Henderson's avatar and banner
and the image of his strip-till claim (`demo/images/kenhenderson-*.jpg`),
and Maya Ortiz's avatar and banner (`demo/images/mayaortiz-*.jpg`), are
crops of them, and no brand is left in them. The crops leave out the print
on Ken's shirt and the maker's name and marks on the rig's hitch, cart and
tractor. The mark on the front of Maya's cap, which no crop of her face
could leave out, is painted out by `demo/images.py` before her crop.

The organizations' marks, logos and banners (`demo/images/*.png`) are drawn
for this repository by `demo/images.py`. Their wordmarks are set as outlines
in Fira Sans, Poppins and Crimson Text (SIL Open Font License 1.1) and TeX
Gyre Schola, Bonum and Heros (GUST Font License). The fonts themselves are
not in this repository.

## Map imagery

Map imagery is requested at run time from the U.S. Geological Survey's National Map (USGSImageryOnly), and is credited on every map as "USGS The National Map: Orthoimagery". No imagery is stored in this repository.
