// Builds the globe textures in public/earth/ from NASA imagery.
// Run once when the sources change: node scripts/build-earth-assets.mjs [cache-dir]
// Requires cwebp on PATH. Downloads are cached in the cache dir so reruns are offline.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const cacheDir = resolve(
  process.argv[2] ?? join(root, "node_modules/.cache/earth"),
);
const publicEarth = join(root, "public/earth");

const ASSETS = [
  {
    // Blue Marble: Next Generation, July 2004, with topography and bathymetry shading.
    url: "https://assets.science.nasa.gov/content/dam/science/esd/eo/images/bmng/bmng-topography-bathymetry/july/world.topo.bathy.200407.3x5400x2700.jpg",
    cacheName: "world.topo.bathy.200407.3x5400x2700.jpg",
    output: "day-4096.webp",
    quality: 82,
  },
  {
    // Earth at Night (Black Marble) 2016, color, 3 km.
    url: "https://assets.science.nasa.gov/content/dam/science/esd/eo/images/imagerecords/144000/144898/BlackMarble_2016_3km.jpg",
    cacheName: "BlackMarble_2016_3km.jpg",
    output: "night-4096.webp",
    quality: 78,
  },
];

async function cached(url, name) {
  const path = join(cacheDir, name);
  if (!existsSync(path)) {
    mkdirSync(cacheDir, { recursive: true });
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${response.status} fetching ${url}`);
    writeFileSync(path, Buffer.from(await response.arrayBuffer()));
  }
  return path;
}

mkdirSync(publicEarth, { recursive: true });
for (const asset of ASSETS) {
  const source = await cached(asset.url, asset.cacheName);
  execFileSync("cwebp", [
    "-quiet",
    "-q",
    String(asset.quality),
    "-m",
    "6",
    "-resize",
    "4096",
    "2048",
    source,
    "-o",
    join(publicEarth, asset.output),
  ]);
  console.log(`wrote public/earth/${asset.output}`);
}
