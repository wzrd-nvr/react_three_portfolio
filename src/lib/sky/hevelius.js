// Hevelius drew his 1690 Uranographia plates on a trapezoidal grid of ecliptic coordinates:
// parallels of latitude are straight, evenly spaced rows and meridians are straight lines that
// converge toward the pole. Modelling that grid fits the plates far better than an affine pin.
//   y = a + b * beta
//   x = c + f * beta + (lambda - l0) * (d + e * beta)
// Angles are in degrees; the fit runs on J2000 positions, which absorbs the plates' 1660 epoch.

const DEG = Math.PI / 180;
const OBLIQUITY = 23.4393 * DEG;

const wrap180 = (degrees) => ((degrees + 540) % 360) - 180;

export function eclipticFromEquatorial(raDegrees, decDegrees) {
  const ra = raDegrees * DEG;
  const dec = decDegrees * DEG;
  const beta = Math.asin(
    Math.sin(dec) * Math.cos(OBLIQUITY) -
      Math.cos(dec) * Math.sin(OBLIQUITY) * Math.sin(ra),
  );
  const lambda = Math.atan2(
    Math.sin(ra) * Math.cos(OBLIQUITY) + Math.tan(dec) * Math.sin(OBLIQUITY),
    Math.cos(ra),
  );
  return [(((lambda / DEG) % 360) + 360) % 360, beta / DEG];
}

export function equatorialFromEcliptic(lambdaDegrees, betaDegrees) {
  const lambda = lambdaDegrees * DEG;
  const beta = betaDegrees * DEG;
  const dec = Math.asin(
    Math.sin(beta) * Math.cos(OBLIQUITY) +
      Math.cos(beta) * Math.sin(OBLIQUITY) * Math.sin(lambda),
  );
  const ra = Math.atan2(
    Math.sin(lambda) * Math.cos(OBLIQUITY) -
      Math.tan(beta) * Math.sin(OBLIQUITY),
    Math.cos(lambda),
  );
  return [(((ra / DEG) % 360) + 360) % 360, dec / DEG];
}

// Least squares for rows * x = values via the normal equations and Gaussian elimination.
function leastSquares(rows, values) {
  const size = rows[0].length;
  const matrix = Array.from({ length: size }, (_, i) => [
    ...Array.from({ length: size }, (_, j) =>
      rows.reduce((sum, row) => sum + row[i] * row[j], 0),
    ),
    rows.reduce((sum, row, k) => sum + row[i] * values[k], 0),
  ]);
  for (let column = 0; column < size; column++) {
    let pivot = column;
    for (let row = column + 1; row < size; row++) {
      if (Math.abs(matrix[row][column]) > Math.abs(matrix[pivot][column]))
        pivot = row;
    }
    [matrix[column], matrix[pivot]] = [matrix[pivot], matrix[column]];
    for (let row = 0; row < size; row++) {
      if (row === column) continue;
      const factor = matrix[row][column] / matrix[column][column];
      for (let k = column; k <= size; k++)
        matrix[row][k] -= factor * matrix[column][k];
    }
  }
  return matrix.map((row, i) => row[size] / row[i]);
}

// anchors: [[pixelX, pixelY, raDegrees, decDegrees], ...]; needs at least three stars.
export function fitTrapezoid(anchors) {
  const ecliptic = anchors.map(([, , ra, dec]) =>
    eclipticFromEquatorial(ra, dec),
  );
  const reference = ecliptic[0][0];
  const l0 =
    reference +
    ecliptic.reduce((sum, [lambda]) => sum + wrap180(lambda - reference), 0) /
      ecliptic.length;
  const [a, b] = leastSquares(
    ecliptic.map(([, beta]) => [1, beta]),
    anchors.map(([, y]) => y),
  );
  const [c, f, d, e] = leastSquares(
    ecliptic.map(([lambda, beta]) => {
      const offset = wrap180(lambda - l0);
      return [1, beta, offset, offset * beta];
    }),
    anchors.map(([x]) => x),
  );
  return { l0, a, b, c, d, e, f };
}

export function trapezoidPixelToEquatorial({ l0, a, b, c, d, e, f }, x, y) {
  const beta = (y - a) / b;
  const lambda = l0 + (x - c - f * beta) / (d + e * beta);
  return equatorialFromEcliptic(lambda, beta);
}

export function trapezoidEquatorialToPixel({ l0, a, b, c, d, e, f }, ra, dec) {
  const [lambda, beta] = eclipticFromEquatorial(ra, dec);
  return [c + f * beta + wrap180(lambda - l0) * (d + e * beta), a + b * beta];
}
