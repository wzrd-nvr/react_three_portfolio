# Sky background credits

Rebuild everything in this folder with `node scripts/build-sky-assets.mjs`.

## starmap-4k.webp, starmap-8k.webp

Deep Star Maps, NASA/Goddard Space Flight Center Scientific Visualization Studio.
Source: https://svs.gsfc.nasa.gov/3895 (starmap_4k.jpg, starmap_8k.jpg), re-encoded as WebP.
Constellation figures in the SVS release are based on those developed for the IAU by Alan MacRobert
of Sky and Telescope magazine (Roger Sinnott and Rick Fienberg); the figure layers are not used here.
NASA imagery is used under the NASA media usage guidelines
(https://www.nasa.gov/nasa-brand-center/images-and-media/). Use does not imply NASA endorsement.

## art/*.webp

Constellation illustrations by Johan Meuris, from the Stellarium "modern" sky culture
(https://github.com/Stellarium/stellarium/tree/master/skycultures/modern/illustrations).
Licensed under the Free Art License 1.3 (https://artlibre.org/licence/lal/en/). These copies are
re-encoded as WebP and gold-tinted at render time; they remain under the Free Art License.
Placement anchors come from the same sky culture's index.json (data under CC BY-SA 4.0).

## art/hevelius-*.webp

Johannes Hevelius, Firmamentum Sobiescianum sive Uranographia (Gdańsk, 1690), plates for Orion, Ursa
Major, Cygnus, Scorpius and Leo. Public domain scans from Wikimedia Commons:
https://commons.wikimedia.org/wiki/Category:Firmamentum_Sobiescianum,_sive_uranographia
(Orion_constellation_Hevelius.jpg, Ursa_Major_constellation_-_Johannes_Hevelius_-_1690.jpg, Cygnus.jpg,
Scorpius_Hevelius.jpg, Leo_Hevelius.jpg). Cropped, inverted to light linework, and feathered; titles
and the frame between half-sheets are removed. These replace the Stellarium art for those five.

## constellations.json

Constellation stick figures and names from d3-celestial by Olaf Frohn
(https://github.com/ofrohn/d3-celestial), BSD-3-Clause, Copyright (c) 2015, Olaf Frohn.
Anchor star positions from d3-celestial's stars.8.json (XHIP catalog).

## src/lib/sky/timezones.json

Principal-city coordinates per time zone from the IANA tz database zone1970.tab (public domain).
