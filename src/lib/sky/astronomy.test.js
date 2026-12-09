import {
  equatorialDirection,
  greenwichSiderealDegrees,
  horizontalDirection,
  localSiderealDegrees,
  observerLocation,
  skyRotation,
} from "./astronomy";

const applyRotation = (m, [x, y, z]) => [
  m[0] * x + m[3] * y + m[6] * z,
  m[1] * x + m[4] * y + m[7] * z,
  m[2] * x + m[5] * y + m[8] * z,
];

const expectVectorClose = (actual, expected) =>
  actual.forEach((value, i) => expect(value).toBeCloseTo(expected[i], 9));

describe("sidereal time", () => {
  it("matches the J2000 epoch constant at 2000-01-01 12:00 UT", () => {
    expect(
      greenwichSiderealDegrees(new Date(Date.UTC(2000, 0, 1, 12))),
    ).toBeCloseTo(280.46061837, 6);
  });

  it("matches Meeus example 12.a (1987-04-10 0h UT is 13h10m46.3668s)", () => {
    const expected = (13 + 10 / 60 + 46.3668 / 3600) * 15;
    expect(
      greenwichSiderealDegrees(new Date(Date.UTC(1987, 3, 10))),
    ).toBeCloseTo(expected, 3);
  });

  it("adds east longitude and wraps into 0..360", () => {
    const date = new Date(Date.UTC(2000, 0, 1, 12));
    expect(localSiderealDegrees(date, 100)).toBeCloseTo(20.46061837, 6);
    expect(localSiderealDegrees(date, -300)).toBeCloseTo(340.46061837, 6);
  });
});

describe("horizontal coordinates", () => {
  it("puts the north celestial pole due north at the observer latitude", () => {
    const [east, up, negativeNorth] = horizontalDirection(0, 90, 123, 40);
    expect(east).toBeCloseTo(0, 9);
    expect(up).toBeCloseTo(Math.sin((40 * Math.PI) / 180), 9);
    expect(negativeNorth).toBeCloseTo(-Math.cos((40 * Math.PI) / 180), 9);
  });

  it("puts a star on the meridian at declination equal to latitude at the zenith", () => {
    expectVectorClose(horizontalDirection(75, 52, 75, 52), [0, 1, 0]);
  });

  it("rises in the east: hour angle -6h on the equator is due east on the horizon", () => {
    expectVectorClose(horizontalDirection(90, 0, 0, 35), [1, 0, 0]);
  });
});

describe("sky rotation", () => {
  it("agrees with the direct formulas for arbitrary stars, times and latitudes", () => {
    const cases = [
      [83.8, -5.4, 12.5, 40.7],
      [279.2, 38.8, 201.3, -33.9],
      [10.7, 89.3, 300, 0],
      [201.3, -11.2, 45.6, 64.1],
    ];
    for (const [ra, dec, lst, lat] of cases) {
      expectVectorClose(
        applyRotation(skyRotation(lst, lat), equatorialDirection(ra, dec)),
        horizontalDirection(ra, dec, lst, lat),
      );
    }
  });
});

describe("observer location", () => {
  it("uses the time zone principal city", () => {
    expect(observerLocation("America/New_York", -300)).toEqual({
      latitude: 40.7,
      longitude: -74,
    });
  });

  it("falls back to the UTC offset for unknown zones", () => {
    expect(observerLocation("Etc/Unknown", 120)).toEqual({
      latitude: 40,
      longitude: 30,
    });
  });
});
