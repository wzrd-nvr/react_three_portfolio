import { equatorialDirection } from './astronomy';
import { projectArt } from './artProjection';
import constellations from '../../../public/sky/constellations.json';

const angleDegrees = (a, b) => (Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])) * 180) / Math.PI;

describe('projectArt', () => {
  const illustrated = constellations.filter((constellation) => constellation.art);
  const stellarium = illustrated.filter((c) => !c.art.trapezoid);
  const hevelius = illustrated.filter((c) => c.art.trapezoid);

  it('illustrates 85 constellations, five of them with Hevelius plates', () => {
    expect(illustrated.length).toBe(85);
    expect(hevelius.map((c) => c.id).sort()).toEqual(['Cyg', 'Leo', 'Ori', 'Sco', 'UMa']);
  });

  it.each(stellarium.map((c) => [c.id, c.art]))('pins %s anchor pixels exactly onto their stars', (id, art) => {
    const { pixelToSphere } = projectArt(art);
    for (const [x, y, ra, dec] of art.anchors) {
      pixelToSphere(x, y).forEach((value, i) => expect(value).toBeCloseTo(equatorialDirection(ra, dec)[i], 9));
    }
  });

  // Hevelius plotted his stars by eye in 1690; a third of a degree is within his own catalogue's scatter.
  it.each(hevelius.map((c) => [c.id, c.art]))('places %s plate stars within 0.35 degrees of the real stars', (id, art) => {
    const { pixelToSphere } = projectArt(art);
    for (const [x, y, ra, dec] of art.anchors) {
      expect(angleDegrees(pixelToSphere(x, y), equatorialDirection(ra, dec))).toBeLessThan(0.35);
    }
  });

  it('builds a closed grid of unit vectors', () => {
    const { positions, uvs, indices } = projectArt(illustrated[0].art, 4);
    expect(positions.length / 3).toBe(25);
    expect(uvs.length / 2).toBe(25);
    expect(indices.length).toBe(4 * 4 * 6);
    for (let i = 0; i < positions.length; i += 3) {
      expect(Math.hypot(positions[i], positions[i + 1], positions[i + 2])).toBeCloseTo(1, 12);
    }
  });
});
