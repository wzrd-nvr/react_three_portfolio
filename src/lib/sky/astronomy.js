import timezones from "./timezones.json";

const DEG = Math.PI / 180;
const J2000 = 2451545.0;
const FALLBACK_LATITUDE = 40;

export const julianDate = (date) => date.getTime() / 86400000 + 2440587.5;

// Greenwich mean sidereal time in degrees (Meeus, Astronomical Algorithms, eq. 12.4).
export function greenwichSiderealDegrees(date) {
  const d = julianDate(date) - J2000;
  const t = d / 36525;
  const gmst =
    280.46061837 +
    360.98564736629 * d +
    0.000387933 * t * t -
    (t * t * t) / 38710000;
  return ((gmst % 360) + 360) % 360;
}

export const localSiderealDegrees = (date, longitude) =>
  (((greenwichSiderealDegrees(date) + longitude) % 360) + 360) % 360;

// Unit vector for a right ascension / declination in the sky sphere's own frame:
// +X toward RA 0h on the equator, +Y toward the north celestial pole, -Z toward RA 6h.
export function equatorialDirection(raDegrees, decDegrees) {
  const ra = raDegrees * DEG;
  const dec = decDegrees * DEG;
  return [
    Math.cos(dec) * Math.cos(ra),
    Math.sin(dec),
    -Math.cos(dec) * Math.sin(ra),
  ];
}

// Where a sky direction appears to an observer, as a world vector: +X east, +Y up, -Z north.
export function horizontalDirection(
  raDegrees,
  decDegrees,
  lstDegrees,
  latitudeDegrees,
) {
  const hourAngle = (lstDegrees - raDegrees) * DEG;
  const dec = decDegrees * DEG;
  const lat = latitudeDegrees * DEG;
  const up =
    Math.sin(lat) * Math.sin(dec) +
    Math.cos(lat) * Math.cos(dec) * Math.cos(hourAngle);
  const north =
    Math.cos(lat) * Math.sin(dec) -
    Math.sin(lat) * Math.cos(dec) * Math.cos(hourAngle);
  const east = -Math.cos(dec) * Math.sin(hourAngle);
  return [east, up, -north];
}

// Column-major 3x3 rotation taking equatorialDirection() vectors to horizontalDirection() vectors.
export function skyRotation(lstDegrees, latitudeDegrees) {
  const raAxis = horizontalDirection(0, 0, lstDegrees, latitudeDegrees);
  const poleAxis = horizontalDirection(0, 90, lstDegrees, latitudeDegrees);
  // The sphere frame's +Z points at RA 18h on the equator.
  const zAxis = horizontalDirection(270, 0, lstDegrees, latitudeDegrees);
  return [...raAxis, ...poleAxis, ...zAxis];
}

// Approximates the visitor's position from their time zone, so the sky needs no location prompt.
export function observerLocation(
  timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone,
  utcOffsetMinutes = -new Date().getTimezoneOffset(),
) {
  const known = timezones[timeZone];
  if (known) return { latitude: known[0], longitude: known[1] };
  return {
    latitude: FALLBACK_LATITUDE,
    longitude: (utcOffsetMinutes / 60) * 15,
  };
}
