import { HOME, ORBIT_PAGES } from "./siteMap";

export const PHONE_MAX_WIDTH = 768;
export const SPIN_SECONDS = 0.45;

// The wheel is cut along its centre by the screen edge. Its visible half holds eight slots,
// 22.5 degrees apart; the hidden half carries a second copy of every page, so turning the wheel
// by whole slots always shows all eight pages in order.
export const SLOT_COUNT = ORBIT_PAGES.length;
export const SLOT_STEP = 180 / SLOT_COUNT;
const FIRST_SLOT = 90 - SLOT_STEP / 2;
const MIDDLE_SLOTS = [SLOT_COUNT / 2 - 1, SLOT_COUNT / 2];

const DEG = Math.PI / 180;
const MIN_HIT_TARGET = 44;

// Desktop: hub on the left edge at mid-height, wheel opening to the right, slots top to bottom.
// Phone: hub on the top edge at mid-width, wheel opening downward, slots left to right.
export const edgeGeometry = ({ width, height }) => {
  if (width < PHONE_MAX_WIDTH) {
    const rx = width / 2 - 28;
    const ry = Math.min(height * 0.32, rx * 1.7);
    return {
      phone: true,
      width,
      height,
      hub: { x: width / 2, y: 0 },
      rx,
      ry,
      outer: { rx: Math.max(width / 2 - 90, 60), ry: Math.min(height - 150, ry + 430) },
      // Narrower fans for longer section lists keep the arc below the wheel.
      sectionStep: (count) => Math.min(20, 90 / Math.max(count - 1, 1)),
      orb: 11,
      sectionOrb: 7,
    };
  }
  const r = Math.min(height * 0.37, width * 0.3);
  const outer = r + 190;
  return {
    phone: false,
    width,
    height,
    hub: { x: 0, y: height / 2 },
    rx: r,
    ry: r,
    outer: { rx: outer, ry: outer },
    sectionStep: () => Math.min(64 / outer / DEG, 14),
    orb: 13,
    sectionOrb: 8,
  };
};

// Screen point at `angle` degrees from the wheel's axis on an ellipse of radii (rx, ry).
export const pointAt = (geometry, angle, rx, ry) => {
  const a = angle * DEG;
  const [dx, dy] = geometry.phone
    ? [-Math.sin(a), Math.cos(a)]
    : [Math.cos(a), -Math.sin(a)];
  return { x: geometry.hub.x + rx * dx, y: geometry.hub.y + ry * dy };
};

// Angle of a slot position; fractional positions occur while the wheel turns.
export const slotAngle = (position) => FIRST_SLOT - SLOT_STEP * position;

// Where page `index` sits when the wheel has turned by `turn` slots: the copy nearest the
// visible half, with a fade for a copy sliding past the edge.
const visibleSlot = (index, turn) => {
  let position = (index + turn) % SLOT_COUNT;
  if (position < 0) position += SLOT_COUNT;
  if (position > SLOT_COUNT - 0.5) position -= SLOT_COUNT;
  const beyond = Math.max(-position, position - (SLOT_COUNT - 1), 0);
  return { position, opacity: Math.max(0, 1 - beyond * 2) };
};

// The smallest whole turn that brings page `index` to one of the two middle slots.
export const turnToMiddle = (index, turn) => {
  let best = turn;
  let bestDistance = Infinity;
  for (let delta = -SLOT_COUNT; delta <= SLOT_COUNT; delta += 1) {
    const candidate = turn + delta;
    const slot = (((index + candidate) % SLOT_COUNT) + SLOT_COUNT) % SLOT_COUNT;
    if (MIDDLE_SLOTS.includes(slot) && Math.abs(delta) < bestDistance) {
      best = candidate;
      bestDistance = Math.abs(delta);
    }
  }
  return best;
};

const pageSide = (geometry, slot) => {
  if (!geometry.phone) return "right";
  if (slot <= 2) return "right";
  if (slot === 3) return "left";
  if (slot === 4) return "right";
  return "left";
};

const sectionSide = (geometry, angle) => {
  if (!geometry.phone) return "right";
  if (angle > 5) return "left";
  if (angle < -5) return "right";
  return "below";
};

// Screen positions for the hub, the eight page orbs and the active page's sections, in CSS
// pixels; the 3D scene draws with an orthographic camera in the same units.
export const orbitLayout = ({ width, height, activeKey, turn, targetTurn }) => {
  const geometry = edgeGeometry({ width, height });
  const { hub, rx, ry, outer } = geometry;

  const homeOffset = geometry.phone ? 110 : 82;
  const homeAt = geometry.phone
    ? { x: hub.x, y: hub.y + homeOffset }
    : { x: hub.x + homeOffset, y: hub.y };

  const pages = ORBIT_PAGES.map((page, index) => {
    const { position, opacity } = visibleSlot(index, turn);
    return {
      ...page,
      index,
      angle: slotAngle(position),
      opacity,
      size: MIN_HIT_TARGET,
      side: pageSide(geometry, Math.round(position)),
      ...pointAt(geometry, slotAngle(position), rx, ry),
    };
  });

  const active = pages.find((page) => page.key === activeKey);
  let sections = [];
  let sectionArc = null;
  if (active && active.sections.length > 0) {
    const slot =
      (((active.index + targetTurn) % SLOT_COUNT) + SLOT_COUNT) % SLOT_COUNT;
    const parent = slotAngle(slot);
    // On phones the fan hangs straight down the tall screen; on desktop it opens beside its page.
    const center = geometry.phone ? 0 : parent;
    const count = active.sections.length;
    const step = geometry.sectionStep(count);
    const angles = active.sections.map(
      (_, i) => center + ((count - 1) / 2 - i) * step,
    );
    sections = active.sections.map((section, i) => ({
      ...section,
      angle: angles[i],
      size: MIN_HIT_TARGET,
      side: sectionSide(geometry, angles[i]),
      ...pointAt(geometry, angles[i], outer.rx, outer.ry),
    }));
    const span = ((count - 1) / 2 + 0.75) * step;
    sectionArc = { parent, center, from: center - span, to: center + span };
  }

  return {
    geometry,
    turn,
    hub: {
      ...HOME,
      ...homeAt,
      size: MIN_HIT_TARGET,
      side: "center",
      opacity: 1,
    },
    pages,
    active,
    sections,
    sectionArc,
  };
};
