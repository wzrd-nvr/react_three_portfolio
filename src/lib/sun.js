// Low-precision solar position from the Astronomical Almanac (good to about 0.01 degrees
// in declination between 1950 and 2050), turned into the point on Earth where the Sun is overhead.
const DEG = Math.PI / 180;
const J2000_MS = Date.UTC(2000, 0, 1, 12);
const MS_PER_DAY = 86400000;

const wrapDegrees = (degrees) => ((((degrees + 180) % 360) + 360) % 360) - 180;

export const subsolarPoint = (date = new Date()) => {
  const n = (date.getTime() - J2000_MS) / MS_PER_DAY;
  const meanLongitude = 280.46 + 0.9856474 * n;
  const meanAnomaly = (357.528 + 0.9856003 * n) * DEG;
  const eclipticLongitude =
    (meanLongitude +
      1.915 * Math.sin(meanAnomaly) +
      0.02 * Math.sin(2 * meanAnomaly)) *
    DEG;
  const obliquity = (23.439 - 0.0000004 * n) * DEG;

  const rightAscension = Math.atan2(
    Math.cos(obliquity) * Math.sin(eclipticLongitude),
    Math.cos(eclipticLongitude),
  );
  const declination = Math.asin(
    Math.sin(obliquity) * Math.sin(eclipticLongitude),
  );
  const greenwichSiderealDegrees = 280.46061837 + 360.98564736629 * n;

  return {
    lat: declination / DEG,
    lon: wrapDegrees(rightAscension / DEG - greenwichSiderealDegrees),
  };
};
