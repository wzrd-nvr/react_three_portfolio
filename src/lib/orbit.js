import { MathUtils, Object3D, PerspectiveCamera, Vector3 } from "three";
import { HOME, ORBIT_PAGES } from "./siteMap";

export const ORBIT_FOV = 32;
export const RING1_RADIUS = 2;
export const ORB_RADIUS = 0.17;
export const SECTION_ORB_RADIUS = 0.12;
// Pose of the collapsed wheel, which the open orbit flies out from.
export const ICON_TILT = [-0.65, 0, 0];

export const PHONE_MAX_WIDTH = 768;

// Ring 2 hangs below ring 1: `depth` along the wheel's normal, away from the viewer, and `drop`
// straight down the screen. Wide screens get a larger orbit around ring 1, sections fanned out
// beside their page with labels outside. Tall screens have no room beside the wheel for labels,
// so ring 2 becomes an upright lower tier of its own, with sections split between its left and
// right arcs so every label points sideways. Phones stack the two tiers down the full height.
const ORIENTATIONS = {
  landscape: {
    tilt: [-1.0, 0, 0.1],
    ring2: { radius: 3.1, depth: 0.35, drop: 0, tilt: [0.22, 0.1, 0] },
    sideArcs: false,
    padX: [0.12, 72, 150],
    ring2PadX: [0.12, 72, 150],
  },
  portrait: {
    tilt: [-0.9, 0, 0],
    ring2: { radius: 3.6, depth: 7.4, drop: 0, tilt: [0.9, 1.1, 0] },
    sideArcs: true,
    padX: [0.22, 80, 120],
    ring2PadX: [0.32, 124, 132],
  },
  phone: {
    tilt: [-0.62, 0, 0],
    ring2: { radius: 4.2, depth: 0, drop: 7.6, tilt: [0.62, 1.2, 0] },
    sideArcs: true,
    fillHeight: true,
    padX: [0.22, 84, 120],
    ring2PadX: [0.32, 124, 132],
  },
};

const FAN_SPACING = MathUtils.degToRad(26);
const SIDE_ARC_SPACING = MathUtils.degToRad(36);
const FIT_SAMPLES = 48;
const MIN_HIT_TARGET = 44;

export const ring1Angle = (index) =>
  Math.PI / 2 - (index * 2 * Math.PI) / ORBIT_PAGES.length;

// Sections fan out clockwise on ring 2 around `centerAngle`.
export const fanAngles = (centerAngle, count) => {
  const spacing = Math.min(FAN_SPACING, (2 * Math.PI) / count);
  return Array.from(
    { length: count },
    (_, i) => centerAngle - (i - (count - 1) / 2) * spacing,
  );
};

// Splits sections clockwise between the right and left arcs of ring 2, keeping its top and bottom
// clear so every label can point sideways, out of the ring.
export const sideArcAngles = (count) => {
  const arc = (center, n) =>
    Array.from({ length: n }, (_, i) =>
      center + ((n - 1) / 2 - i) * SIDE_ARC_SPACING,
    );
  const right = Math.ceil(count / 2);
  return [...arc(0, right), ...arc(Math.PI, count - right)];
};

export const onCircle = (radius, angle) =>
  new Vector3(radius * Math.cos(angle), radius * Math.sin(angle), 0);

const clamp = (value, [fraction, min, max]) =>
  Math.min(Math.max(value * fraction, min), max);

const labelSide = (dx, dy) => {
  if (Math.abs(dx) > 0.4 * Math.hypot(dx, dy)) return dx > 0 ? "right" : "left";
  return dy > 0 ? "below" : "above";
};

// Screen positions for every orb in the open orbit, from the same camera and transforms the 3D
// scene uses, so links can sit over orbs without a WebGL context.
export const orbitLayout = ({ width, height, activeKey, reserveBottom = 0 }) => {
  let orientation = ORIENTATIONS.landscape;
  if (width < PHONE_MAX_WIDTH) orientation = ORIENTATIONS.phone;
  else if (width / height < 0.9) orientation = ORIENTATIONS.portrait;
  const { tilt, ring2: ring2Pose } = orientation;
  const camera = new PerspectiveCamera(ORBIT_FOV, width / height, 0.1, 100);
  const wheel = new Object3D();
  wheel.rotation.set(...tilt);
  const ring2 = new Object3D();
  ring2.rotation.set(...ring2Pose.tilt);
  ring2.position
    .set(0, -ring2Pose.drop, 0)
    .applyQuaternion(wheel.quaternion.clone().invert())
    .add(new Vector3(0, 0, -ring2Pose.depth));
  wheel.add(ring2);
  wheel.updateMatrixWorld(true);
  wheel.position.y = -ring2.localToWorld(new Vector3()).y / 2;
  wheel.updateMatrixWorld(true);

  const toScreen = (world) => {
    const p = world.clone().project(camera);
    return { x: ((p.x + 1) / 2) * width, y: ((1 - p.y) / 2) * height };
  };
  const halfFovTan = Math.tan(MathUtils.degToRad(ORBIT_FOV / 2));
  const pixelsPerUnitAt = (world) =>
    height / (2 * halfFovTan * (camera.position.z - world.z));

  const ring1Pad = clamp(width, orientation.padX);
  const ring2Pad = clamp(width, orientation.ring2PadX);
  const outline = () => {
    const points = [];
    for (let i = 0; i < FIT_SAMPLES; i += 1) {
      const angle = (i / FIT_SAMPLES) * Math.PI * 2;
      points.push({
        point: wheel.localToWorld(onCircle(RING1_RADIUS + ORB_RADIUS, angle)),
        padX: ring1Pad,
      });
      points.push({
        point: ring2.localToWorld(onCircle(ring2Pose.radius + SECTION_ORB_RADIUS, angle)),
        padX: ring2Pad,
      });
    }
    return points;
  };

  // Margins leave room for labels beside the outermost orbs, and for the toggle when it sits at
  // the bottom of the screen.
  const padTop = clamp(height, [0.06, 40, 64]);
  const padBottom = Math.max(padTop, reserveBottom);
  const fitDistance = (points) => {
    const fits = (distance) => {
      camera.position.set(0, 0, distance);
      camera.updateMatrixWorld();
      return points.every(({ point, padX }) => {
        const { x, y } = toScreen(point);
        return x >= padX && x <= width - padX && y >= padTop && y <= height - padBottom;
      });
    };
    let near = 4;
    let far = 120;
    for (let i = 0; i < 24; i += 1) {
      const mid = (near + far) / 2;
      if (fits(mid)) far = mid;
      else near = mid;
    }
    camera.position.set(0, 0, far);
    camera.updateMatrixWorld();
    return far;
  };

  // Phones fit, then slide both tiers to the middle of the space left between the margins, and
  // refit, so they fill the height.
  let distance = fitDistance(outline());
  for (let pass = 0; orientation.fillHeight && pass < 3; pass += 1) {
    const ys = outline().map(({ point }) => toScreen(point).y);
    const offset = (padTop + height - padBottom) / 2 - (Math.min(...ys) + Math.max(...ys)) / 2;
    wheel.position.y -= offset / (height / (2 * halfFovTan * distance));
    wheel.updateMatrixWorld(true);
    distance = fitDistance(outline());
  }

  const place = (world, radius, center) => {
    const point = toScreen(world);
    return {
      ...point,
      size: Math.max(MIN_HIT_TARGET, 2 * radius * pixelsPerUnitAt(world) + 8),
      side: labelSide(point.x - center.x, point.y - center.y),
    };
  };

  const hubWorld = wheel.localToWorld(new Vector3());
  const hub = { ...HOME, ...place(hubWorld, 0.36, toScreen(hubWorld)), side: 'below' };
  const pages = ORBIT_PAGES.map((page, index) => ({
    ...page,
    angle: ring1Angle(index),
    ...place(
      wheel.localToWorld(onCircle(RING1_RADIUS, ring1Angle(index))),
      ORB_RADIUS,
      hub,
    ),
  }));

  const active = pages.find((page) => page.key === activeKey);
  const ring2Center = toScreen(ring2.localToWorld(new Vector3()));
  const sections = active
    ? (orientation.sideArcs
        ? sideArcAngles(active.sections.length)
        : fanAngles(active.angle, active.sections.length)
      ).map((angle, i) => {
        const orb = place(
          ring2.localToWorld(onCircle(ring2Pose.radius, angle)),
          SECTION_ORB_RADIUS,
          ring2Center,
        );
        if (orientation.sideArcs) orb.side = Math.cos(angle) > 0 ? 'right' : 'left';
        return { ...active.sections[i], angle, ...orb };
      })
    : [];

  return {
    width,
    height,
    distance,
    tilt,
    position: wheel.position.toArray(),
    ring2: { ...ring2Pose, position: ring2.position.toArray() },
    hub,
    pages,
    active,
    sections,
  };
};
