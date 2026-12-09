import { equatorialDirection } from "./astronomy";
import { trapezoidPixelToEquatorial } from "./hevelius";

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const scale = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const add = (...vectors) =>
  vectors.reduce(
    (sum, v) => [sum[0] + v[0], sum[1] + v[1], sum[2] + v[2]],
    [0, 0, 0],
  );
const normalize = (a) => scale(a, 1 / Math.hypot(...a));

// Solves the 3x3 system m * x = b by Cramer's rule; m is row-major.
function solve3(m, b) {
  const det = (r) =>
    r[0][0] * (r[1][1] * r[2][2] - r[1][2] * r[2][1]) -
    r[0][1] * (r[1][0] * r[2][2] - r[1][2] * r[2][0]) +
    r[0][2] * (r[1][0] * r[2][1] - r[1][1] * r[2][0]);
  const d = det(m);
  return [0, 1, 2].map(
    (column) =>
      det(
        m.map((row, i) => row.map((value, j) => (j === column ? b[i] : value))),
      ) / d,
  );
}

// Stellarium's placement: three anchor pixels pinned to three stars through an affine map in the
// gnomonic (tangent) plane at the stars' centre.
function stellariumMapper(anchors) {
  const stars = anchors.map(([, , ra, dec]) => equatorialDirection(ra, dec));
  const center = normalize(add(...stars));
  const reference = Math.abs(center[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const east = normalize(cross(reference, center));
  const north = cross(center, east);
  const tangent = (v) => {
    const onPlane = scale(v, 1 / dot(v, center));
    return [dot(onPlane, east), dot(onPlane, north)];
  };
  const pixelRows = anchors.map(([x, y]) => [x, y, 1]);
  const targets = stars.map(tangent);
  const uCoefficients = solve3(
    pixelRows,
    targets.map((t) => t[0]),
  );
  const vCoefficients = solve3(
    pixelRows,
    targets.map((t) => t[1]),
  );
  return (x, y) => {
    const u = uCoefficients[0] * x + uCoefficients[1] * y + uCoefficients[2];
    const v = vCoefficients[0] * x + vCoefficients[1] * y + vCoefficients[2];
    return normalize(add(center, scale(east, u), scale(north, v)));
  };
}

const heveliusMapper = (trapezoid) => (x, y) =>
  equatorialDirection(...trapezoidPixelToEquatorial(trapezoid, x, y));

// Returns a grid mesh on the unit sphere for a constellation illustration; uv.y is flipped so
// image row 0 is the texture top.
export function projectArt(art, segments = 16) {
  const pixelToSphere = art.trapezoid
    ? heveliusMapper(art.trapezoid)
    : stellariumMapper(art.anchors);

  const positions = [];
  const uvs = [];
  for (let row = 0; row <= segments; row++) {
    for (let column = 0; column <= segments; column++) {
      positions.push(
        ...pixelToSphere(
          (column / segments) * art.width,
          (row / segments) * art.height,
        ),
      );
      uvs.push(column / segments, 1 - row / segments);
    }
  }

  const indices = [];
  const stride = segments + 1;
  for (let row = 0; row < segments; row++) {
    for (let column = 0; column < segments; column++) {
      const a = row * stride + column;
      indices.push(a, a + stride, a + 1, a + 1, a + stride, a + stride + 1);
    }
  }

  return { positions, uvs, indices, pixelToSphere };
}
