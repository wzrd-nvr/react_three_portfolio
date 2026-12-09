// Builds the sky background assets in public/sky/ and src/lib/sky/ from their upstream sources.
// Run once when the sources change: node scripts/build-sky-assets.mjs <cache-dir>
// Requires cwebp and ffmpeg on PATH. Downloads are cached in <cache-dir> so reruns are offline.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { fitTrapezoid } from "../src/lib/sky/hevelius.js";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const cacheDir = resolve(
  process.argv[2] ?? join(root, "node_modules/.cache/sky"),
);
const publicSky = join(root, "public/sky");
const libSky = join(root, "src/lib/sky");

const SOURCES = {
  starmap4k:
    "https://svs.gsfc.nasa.gov/vis/a000000/a003800/a003895/starmap_4k.jpg",
  starmap8k:
    "https://svs.gsfc.nasa.gov/vis/a000000/a003800/a003895/starmap_8k.jpg",
  d3Lines:
    "https://raw.githubusercontent.com/ofrohn/d3-celestial/master/data/constellations.lines.json",
  d3Names:
    "https://raw.githubusercontent.com/ofrohn/d3-celestial/master/data/constellations.json",
  d3Stars:
    "https://raw.githubusercontent.com/ofrohn/d3-celestial/master/data/stars.8.json",
  stellarium:
    "https://raw.githubusercontent.com/Stellarium/stellarium/master/skycultures/modern/index.json",
  stellariumArt:
    "https://raw.githubusercontent.com/Stellarium/stellarium/master/skycultures/modern/",
  zones: "https://raw.githubusercontent.com/eggert/tz/main/zone1970.tab",
};

async function cached(url, name) {
  const path = join(cacheDir, name);
  if (!existsSync(path)) {
    mkdirSync(dirname(path), { recursive: true });
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${response.status} fetching ${url}`);
    writeFileSync(path, Buffer.from(await response.arrayBuffer()));
  }
  return path;
}

const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));
const round = (value, places = 3) => Number(value.toFixed(places));
// d3-celestial stores right ascension as longitude in -180..180 degrees.
const raFromLongitude = (lon) => (lon < 0 ? lon + 360 : lon);

function webp(input, output, quality) {
  execFileSync("cwebp", [
    "-quiet",
    "-q",
    String(quality),
    "-m",
    "6",
    input,
    "-o",
    output,
  ]);
}

async function buildStarmaps() {
  webp(
    await cached(SOURCES.starmap4k, "starmap_4k.jpg"),
    join(publicSky, "starmap-4k.webp"),
    82,
  );
  webp(
    await cached(SOURCES.starmap8k, "starmap_8k.jpg"),
    join(publicSky, "starmap-8k.webp"),
    80,
  );
}

// Hevelius, Firmamentum Sobiescianum sive Uranographia (1690), public-domain scans on Wikimedia Commons.
// crop and erase are [x, y, width, height] and anchors are [x, y, HIP], in the source image's own pixels.
// erase blanks plate furniture that would read wrongly on the sky, such as mirrored titles. bands are
// [y, height] rows of the frame between a plate's two half-sheets, patched from the rows on either side. The plates
// show the sky mirrored, as on a globe; the fitted projection undoes that, so the scans are used as-is.
const COMMONS = "https://upload.wikimedia.org/wikipedia/commons/";
const HEVELIUS = {
  Ori: {
    erase: [[536, 62, 96, 28]],
    source: `${COMMONS}4/45/Orion_constellation_Hevelius.jpg`,
    crop: [335, 20, 440, 700],
    anchors: [[637.6, 303, 27989], [514.8, 313.5, 25336], [457.4, 570.7, 24436], [534.2, 435.6, 25930], [548.4, 452.3, 26311], [567.6, 465, 26727], [557.7, 255.9, 26207]],
  },
  UMa: {
    erase: [[826, 386, 264, 44]],
    source: `${COMMONS}thumb/d/dd/Ursa_Major_constellation_-_Johannes_Hevelius_-_1690.jpg/1920px-Ursa_Major_constellation_-_Johannes_Hevelius_-_1690.jpg`,
    crop: [300, 340, 1270, 960],
    anchors: [[1508.2, 417.6, 67301], [1326.1, 370.4, 65378], [1240, 421, 62956], [1133.8, 495.4, 59774], [897.4, 547.4, 54061], [1139.1, 616, 58001], [958.4, 675, 53910]],
  },
  Cyg: {
    erase: [[597, 156, 70, 30]],
    source: `${COMMONS}3/35/Cygnus.jpg`,
    crop: [291, 20, 520, 640],
    anchors: [[319.5, 506, 95947], [478.5, 264, 97165], [541, 380, 100453], [616, 338.5, 102098], [579.5, 500, 102488]],
  },
  Sco: {
    bands: [[299, 6]],
    erase: [[212, 186, 90, 28]],
    source: `${COMMONS}1/1b/Scorpius_Hevelius.jpg`,
    crop: [40, 100, 560, 490],
    anchors: [[353.2, 358, 80763], [543, 483.6, 85927], [426, 457.6, 82396], [436, 505, 82514], [494, 569.6, 84143], [265.6, 283.2, 78820], [258, 324, 78401], [265.2, 370, 78265], [326, 352, 80112], [375.2, 378.8, 81266]],
  },
  Leo: {
    bands: [[392, 13]],
    erase: [[509, 151, 60, 33]],
    source: `${COMMONS}f/fb/Leo_Hevelius.jpg`,
    crop: [163, 15, 720, 535],
    anchors: [[423.4, 383.9, 49669], [798.5, 178.2, 57632], [421.3, 238.1, 50583], [624, 140, 54872], [660, 224, 54879], [388, 183, 50335], [390, 308, 49583]],
  },
};
const HEVELIUS_MAX_WIDTH = 1024;

// Turns the engraving into light linework on black so it can be blended additively and tinted,
// and feathers the crop edges so neighbouring figures fade out instead of ending in a hard line.
async function buildHeveliusArt(id, plate, starByHip) {
  const [cropX, cropY, cropWidth, cropHeight] = plate.crop;
  const factor = Math.min(1, HEVELIUS_MAX_WIDTH / cropWidth);
  const width = Math.round(cropWidth * factor);
  const height = Math.round(cropHeight * factor);
  const feather = Math.round(0.12 * Math.min(width, height));
  const source = await cached(plate.source, `hevelius/${id}.jpg`);
  const png = join(cacheDir, `hevelius/${id}.png`);
  const patches = (plate.bands ?? []).map(([y, h], i) => {
    const top = Math.ceil(h / 2);
    return [
      `[p${i}]split=3[m${i}][a${i}][b${i}]`,
      `[a${i}]crop=iw:1:0:${y - 1},scale=iw:${top}[t${i}]`,
      `[b${i}]crop=iw:1:0:${y + h},scale=iw:${h - top}[u${i}]`,
      `[m${i}][t${i}]overlay=0:${y}[n${i}]`,
      `[n${i}][u${i}]overlay=0:${y + top}[q${i}]`,
      // Smears the repeated rows vertically so the patch reads as a soft seam, not streaks.
      `[q${i}]split[r${i}][v${i}]`,
      `[v${i}]crop=iw:${h + 8}:0:${y - 4},gblur=sigma=0.5:sigmaV=4[w${i}]`,
      `[r${i}][w${i}]overlay=0:${y - 4}[p${i + 1}]`,
    ].join(";");
  });
  const finish = [
    ...(plate.erase ?? []).map(([x, y, w, h]) => `drawbox=x=${x}:y=${y}:w=${w}:h=${h}:color=white:t=fill`),
    `crop=${cropWidth}:${cropHeight}:${cropX}:${cropY}`,
    `scale=${width}:${height}`,
    "format=gray",
    "negate",
    "lut=y='clip((val-70)*1.5,0,255)'",
    `geq=lum='lum(X,Y)*min(1,min(min(X,W-1-X),min(Y,H-1-Y))/${feather})'`,
  ].join(",");
  execFileSync("ffmpeg", [
    "-loglevel", "error", "-y", "-i", source, "-filter_complex",
    ["[0]null[p0]", ...patches, `[p${patches.length}]${finish}`].join(";"),
    png,
  ]);
  const file = `art/hevelius-${id.toLowerCase()}.webp`;
  webp(png, join(publicSky, file), 78);

  const anchors = plate.anchors.map(([x, y, hip]) => {
    const coordinates = starByHip.get(hip);
    if (!coordinates) throw new Error(`HIP ${hip} for ${id} is missing from stars.8.json`);
    return [
      round((x - cropX) * factor, 1),
      round((y - cropY) * factor, 1),
      round(raFromLongitude(coordinates[0]), 4),
      round(coordinates[1], 4),
    ];
  });
  const trapezoid = Object.fromEntries(Object.entries(fitTrapezoid(anchors)).map(([key, value]) => [key, round(value, 6)]));
  return { file, width, height, anchors, trapezoid, style: "hevelius" };
}

async function buildConstellations() {
  const lines = readJson(
    await cached(SOURCES.d3Lines, "constellations.lines.json"),
  );
  const names = readJson(await cached(SOURCES.d3Names, "constellations.json"));
  const stars = readJson(await cached(SOURCES.d3Stars, "stars.8.json"));
  const stellarium = readJson(
    await cached(SOURCES.stellarium, "stellarium-modern.json"),
  );

  const starByHip = new Map(
    stars.features.map((star) => [star.id, star.geometry.coordinates]),
  );
  const nameById = new Map(
    names.features.map((feature) => [feature.id, feature.properties.name]),
  );
  const artById = new Map(
    stellarium.constellations
      .filter((c) => c.image)
      .map((c) => [c.id.split(" ").pop(), c.image]),
  );

  mkdirSync(join(publicSky, "art"), { recursive: true });
  const constellations = [];
  for (const feature of lines.features) {
    const id = feature.id;
    const entry = {
      id,
      name: nameById.get(id) ?? id,
      lines: feature.geometry.coordinates.map((line) =>
        line.map(([lon, lat]) => [round(raFromLongitude(lon)), round(lat)]),
      ),
    };

    const image = artById.get(id);
    if (HEVELIUS[id]) {
      entry.art = await buildHeveliusArt(id, HEVELIUS[id], starByHip);
    } else if (image) {
      const anchors = image.anchors.map(({ hip, pos }) => {
        const coordinates = starByHip.get(hip);
        if (!coordinates)
          throw new Error(`HIP ${hip} for ${id} is missing from stars.8.json`);
        return [
          pos[0],
          pos[1],
          round(raFromLongitude(coordinates[0]), 4),
          round(coordinates[1], 4),
        ];
      });
      const file = image.file
        .replace("illustrations/", "art/")
        .replace(/\.png$/, ".webp");
      webp(
        await cached(SOURCES.stellariumArt + image.file, image.file),
        join(publicSky, file),
        75,
      );
      entry.art = {
        file,
        width: image.size[0],
        height: image.size[1],
        anchors,
      };
    }
    constellations.push(entry);
  }

  writeFileSync(
    join(publicSky, "constellations.json"),
    JSON.stringify(constellations),
  );
  return constellations.length;
}

// ISO 6709 sign-degrees-minutes[-seconds], e.g. +404251 or -0740023.
function parseIso6709(part, degreeDigits) {
  const sign = part[0] === "-" ? -1 : 1;
  const digits = part.slice(1);
  const degrees = Number(digits.slice(0, degreeDigits));
  const minutes = Number(digits.slice(degreeDigits, degreeDigits + 2));
  const seconds = Number(digits.slice(degreeDigits + 2) || 0);
  return sign * (degrees + minutes / 60 + seconds / 3600);
}

async function buildTimezones() {
  const table = readFileSync(
    await cached(SOURCES.zones, "zone1970.tab"),
    "utf8",
  );
  const zones = {};
  for (const row of table.split("\n")) {
    if (!row || row.startsWith("#")) continue;
    const [, coordinates, zone] = row.split("\t");
    const [, lat, lon] = coordinates.match(/^([+-]\d+)([+-]\d+)$/);
    zones[zone] = [
      round(parseIso6709(lat, 2), 1),
      round(parseIso6709(lon, 3), 1),
    ];
  }
  mkdirSync(libSky, { recursive: true });
  writeFileSync(join(libSky, "timezones.json"), JSON.stringify(zones));
  return Object.keys(zones).length;
}

mkdirSync(publicSky, { recursive: true });
await buildStarmaps();
const constellationCount = await buildConstellations();
const zoneCount = await buildTimezones();
console.log(
  `Built ${constellationCount} constellations and ${zoneCount} time zones into ${publicSky} and ${libSky}`,
);
