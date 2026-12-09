import { subsolarPoint } from "./sun";

const angularDistance = (a, b) => Math.abs(((a - b + 540) % 360) - 180);

describe("subsolarPoint", () => {
  it("puts the Sun over the equator at the March 2024 equinox", () => {
    const { lat } = subsolarPoint(new Date(Date.UTC(2024, 2, 20, 3, 6)));
    expect(Math.abs(lat)).toBeLessThan(0.05);
  });

  it("puts the Sun over the Tropic of Cancer at the June 2024 solstice", () => {
    const { lat } = subsolarPoint(new Date(Date.UTC(2024, 5, 20, 20, 51)));
    expect(lat).toBeCloseTo(23.44, 1);
  });

  it("puts the Sun over the Tropic of Capricorn at the December 2024 solstice", () => {
    const { lat } = subsolarPoint(new Date(Date.UTC(2024, 11, 21, 9, 21)));
    expect(lat).toBeCloseTo(-23.44, 1);
  });

  it("places the Sun near Greenwich at noon UTC, offset by the equation of time", () => {
    // Early November the Sun runs about 16.4 minutes fast, so at 12:00 UTC it is ~4.1 degrees west.
    const november = subsolarPoint(new Date(Date.UTC(2024, 10, 3, 12)));
    expect(november.lon).toBeCloseTo(-4.1, 0);
    // Mid February it runs about 14.2 minutes slow, so it has not reached Greenwich yet.
    const february = subsolarPoint(new Date(Date.UTC(2024, 1, 11, 12)));
    expect(february.lon).toBeCloseTo(3.55, 0);
  });

  it("moves 15 degrees west per hour and stays within -180..180", () => {
    const start = Date.UTC(2025, 6, 1, 0);
    for (let hour = 0; hour < 24; hour++) {
      const now = subsolarPoint(new Date(start + hour * 3600000));
      const next = subsolarPoint(new Date(start + (hour + 1) * 3600000));
      expect(now.lon).toBeGreaterThanOrEqual(-180);
      expect(now.lon).toBeLessThan(180);
      expect(angularDistance(now.lon - 15, next.lon)).toBeLessThan(0.1);
    }
  });
});
