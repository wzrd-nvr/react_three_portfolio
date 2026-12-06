// Builds the sky background assets in public/sky/ and src/lib/sky/ from their upstream sources.
// Run once when the sources change: node scripts/build-sky-assets.mjs <cache-dir>
// Requires cwebp on PATH. Downloads are cached in <cache-dir> so reruns are offline.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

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
    if (image) {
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
