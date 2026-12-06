import { equatorialDirection } from './astronomy';
import { projectArt } from './artProjection';
import constellations from '../../../public/sky/constellations.json';

describe('projectArt', () => {
  const illustrated = constellations.filter((constellation) => constellation.art);

  it('covers every illustrated constellation', () => {
    expect(illustrated.length).toBe(85);
  });

  it.each(illustrated.map((c) => [c.id, c.art]))('pins %s anchor pixels onto their stars', (id, art) => {
    const { pixelToSphere } = projectArt(art);
    for (const [x, y, ra, dec] of art.anchors) {
      pixelToSphere(x, y).forEach((value, i) => expect(value).toBeCloseTo(equatorialDirection(ra, dec)[i], 9));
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
