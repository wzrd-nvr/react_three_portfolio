import {
  eclipticFromEquatorial,
  equatorialFromEcliptic,
  fitTrapezoid,
  trapezoidEquatorialToPixel,
  trapezoidPixelToEquatorial,
} from './hevelius';

describe('ecliptic coordinates', () => {
  it('maps the vernal equinox to the ecliptic origin', () => {
    const [lambda, beta] = eclipticFromEquatorial(0, 0);
    expect(lambda).toBeCloseTo(0, 9);
    expect(beta).toBeCloseTo(0, 9);
  });

  it('puts the north ecliptic pole at RA 18h, Dec 90 minus the obliquity', () => {
    expect(eclipticFromEquatorial(270, 66.5607)[1]).toBeCloseTo(90, 3);
  });

  it('round-trips arbitrary positions', () => {
    for (const [ra, dec] of [[83.8, -5.4], [201.3, 54.9], [310.4, 45.3], [247.4, -26.4]]) {
      const [backRa, backDec] = equatorialFromEcliptic(...eclipticFromEquatorial(ra, dec));
      expect(backRa).toBeCloseTo(ra, 9);
      expect(backDec).toBeCloseTo(dec, 9);
    }
  });
});

describe('trapezoid plates', () => {
  const plate = { l0: 120, a: 900, b: -18, c: 400, d: -17, e: 0.12, f: 1.5 };
  const stars = [[110, 10], [125, 30], [131, 22], [118, 41], [122, 18]].map(([lambda, beta]) => equatorialFromEcliptic(lambda, beta));
  const anchors = stars.map(([ra, dec]) => [...trapezoidEquatorialToPixel(plate, ra, dec), ra, dec]);

  it('recovers the grid that drew a set of stars', () => {
    const fitted = fitTrapezoid(anchors);
    for (const key of ['a', 'b', 'd', 'e']) expect(fitted[key]).toBeCloseTo(plate[key], 6);
    const [x, y] = trapezoidEquatorialToPixel(fitted, ...stars[0]);
    expect(x).toBeCloseTo(anchors[0][0], 6);
    expect(y).toBeCloseTo(anchors[0][1], 6);
  });

  it('inverts pixel to sky', () => {
    const [ra, dec] = trapezoidPixelToEquatorial(plate, anchors[2][0], anchors[2][1]);
    expect(ra).toBeCloseTo(stars[2][0], 9);
    expect(dec).toBeCloseTo(stars[2][1], 9);
  });
});
