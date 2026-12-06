import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import {
  ICON_TILT,
  ORB_RADIUS,
  ORBIT_FOV,
  RING1_RADIUS,
  SECTION_ORB_RADIUS,
  onCircle,
  ring1Angle,
} from "../lib/orbit";
import { ORBIT_PAGES } from "../lib/siteMap";

const FALLBACK_BRASS = "#c39b48";
const HUB_COLLAR_RADIUS = 0.36;

const OPEN_SECONDS = 0.6;
const RING2_RISE_RATE = 9;
const TICK_INTERVAL_MS = 1000;
const TICK_SECONDS = 0.3;
const TICK_ANGLE = (2 * Math.PI) / 120;

const brassColor = () =>
  getComputedStyle(document.documentElement)
    .getPropertyValue("--color-brass")
    .trim() || FALLBACK_BRASS;

const useBrass = () =>
  useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: brassColor(),
        metalness: 1,
        roughness: 0.36,
        anisotropy: 0.6,
      }),
    [],
  );

const RoomLight = () => {
  const { gl, scene, invalidate } = useThree();
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const room = new RoomEnvironment();
    const environment = pmrem.fromScene(room, 0.04).texture;
    scene.environment = environment;
    invalidate();
    return () => {
      scene.environment = null;
      environment.dispose();
      room.dispose();
      pmrem.dispose();
    };
  }, [gl, scene, invalidate]);
  return null;
};

const Lights = () => (
  <>
    <RoomLight />
    <directionalLight position={[3, 5, 6]} intensity={1.4} />
  </>
);

const Rod = ({ from, to, radius, material }) => {
  const { position, quaternion, length } = useMemo(() => {
    const direction = to.clone().sub(from);
    return {
      position: from.clone().add(to).multiplyScalar(0.5),
      quaternion: new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        direction.clone().normalize(),
      ),
      length: direction.length(),
    };
  }, [from, to]);
  return (
    <mesh position={position} quaternion={quaternion} material={material}>
      <cylinderGeometry args={[radius, radius, length, 10]} />
    </mesh>
  );
};

const Wheel = ({ material, weight = 1, orbScale = 1, activeKey }) => {
  const spokes = useMemo(
    () =>
      ORBIT_PAGES.map((page, index) => ({
        key: page.key,
        from: onCircle(HUB_COLLAR_RADIUS, ring1Angle(index)),
        to: onCircle(RING1_RADIUS, ring1Angle(index)),
      })),
    [],
  );
  return (
    <group>
      <mesh material={material}>
        <sphereGeometry args={[0.24 * Math.sqrt(weight), 32, 16]} />
      </mesh>
      <mesh material={material}>
        <torusGeometry args={[HUB_COLLAR_RADIUS, 0.045 * weight, 12, 48]} />
      </mesh>
      <mesh material={material}>
        <torusGeometry args={[RING1_RADIUS, 0.05 * weight, 16, 128]} />
      </mesh>
      <mesh material={material}>
        <torusGeometry args={[RING1_RADIUS - 0.16, 0.016 * weight, 8, 128]} />
      </mesh>
      {spokes.map((spoke) => (
        <group key={spoke.key}>
          <Rod
            from={spoke.from}
            to={spoke.to}
            radius={0.022 * weight}
            material={material}
          />
          <mesh
            position={spoke.to}
            scale={spoke.key === activeKey ? 1.3 : 1}
            material={material}
          >
            <sphereGeometry args={[ORB_RADIUS * orbScale, 32, 16]} />
          </mesh>
        </group>
      ))}
    </group>
  );
};

const SectionRing = ({ layout, material, reducedMotion }) => {
  const { invalidate } = useThree();
  const ringRef = useRef(null);
  const strutRef = useRef(null);
  const rise = useRef(reducedMotion ? 1 : 0);
  const fading = useMemo(() => {
    const clone = material.clone();
    clone.transparent = true;
    return clone;
  }, [material]);
  useEffect(() => () => fading.dispose(), [fading]);

  const parent = layout.active;
  const parentPoint = useMemo(
    () => onCircle(RING1_RADIUS, parent.angle),
    [parent.angle],
  );
  const strutEnd = useMemo(
    () => onCircle(layout.ring2.radius, parent.angle),
    [parent.angle],
  );
  const scratch = useMemo(() => new THREE.Vector3(), []);
  const up = useMemo(() => new THREE.Vector3(0, 1, 0), []);

  useFrame((_, delta) => {
    const ring = ringRef.current;
    if (reducedMotion) rise.current = 1;
    else
      rise.current +=
        (1 - rise.current) *
        (1 - Math.exp(-Math.min(delta, 0.25) * RING2_RISE_RATE));
    if (rise.current > 0.999) rise.current = 1;
    const r = rise.current;

    const [x, y, z] = layout.ring2.position;
    ring.position.set(x, y, z - 1.2 * (1 - r));
    ring.scale.setScalar(0.75 + 0.25 * r);
    ring.updateMatrix();
    fading.opacity = r;

    // A rod ties the page's orb to the point under it on ring 2.
    const strut = strutRef.current;
    scratch.copy(strutEnd).applyMatrix4(ring.matrix);
    const direction = scratch.clone().sub(parentPoint);
    strut.position.copy(parentPoint).addScaledVector(direction, 0.5);
    strut.quaternion.setFromUnitVectors(up, direction.clone().normalize());
    strut.scale.set(1, direction.length(), 1);

    if (r < 1) invalidate();
  });

  return (
    <>
      <mesh ref={strutRef} material={fading}>
        <cylinderGeometry args={[0.012, 0.012, 1, 8]} />
      </mesh>
      <group ref={ringRef} rotation={layout.ring2.tilt}>
        <mesh material={fading}>
          <torusGeometry args={[layout.ring2.radius, 0.022, 12, 160]} />
        </mesh>
        {layout.sections.map((section) => (
          <mesh
            key={section.id}
            position={onCircle(layout.ring2.radius, section.angle)}
            material={fading}
          >
            <sphereGeometry args={[SECTION_ORB_RADIUS, 24, 12]} />
          </mesh>
        ))}
      </group>
    </>
  );
};

// Flies the wheel from the collapsed button at the left edge into the open orbit: one move with an
// exponential ease-out, unwinding a quarter of a spoke as it lands.
const Opening = ({ layout, origin, reducedMotion, children }) => {
  const { size, invalidate } = useThree();
  const carrierRef = useRef(null);
  const spinRef = useRef(null);
  const startedAt = useRef(null);

  const pose = useMemo(() => {
    const halfHeight =
      Math.tan(THREE.MathUtils.degToRad(ORBIT_FOV / 2)) * layout.distance;
    const halfWidth = (halfHeight * size.width) / size.height;
    const pixelsPerUnit = size.height / (2 * halfHeight);
    return {
      start: new THREE.Vector3(
        ((origin.x / size.width) * 2 - 1) * halfWidth,
        -((origin.y / size.height) * 2 - 1) * halfHeight,
        0,
      ),
      startScale:
        origin.size / 2 / ((RING1_RADIUS + ORB_RADIUS) * pixelsPerUnit),
      end: new THREE.Vector3(...layout.position),
      startQuaternion: new THREE.Quaternion().setFromEuler(
        new THREE.Euler(...ICON_TILT),
      ),
      endQuaternion: new THREE.Quaternion().setFromEuler(
        new THREE.Euler(...layout.tilt),
      ),
    };
  }, [layout.distance, layout.tilt, layout.position, origin, size]);

  // Timed by the wall clock, so slow frames shorten the motion instead of stretching it.
  useFrame(({ clock }) => {
    startedAt.current ??= clock.getElapsedTime();
    const t = reducedMotion
      ? 1
      : Math.min(1, (clock.getElapsedTime() - startedAt.current) / OPEN_SECONDS);
    const eased = t >= 1 ? 1 : 1 - 2 ** (-10 * t);

    const carrier = carrierRef.current;
    carrier.position.lerpVectors(pose.start, pose.end, eased);
    carrier.scale.setScalar(THREE.MathUtils.lerp(pose.startScale, 1, eased));
    carrier.quaternion.slerpQuaternions(
      pose.startQuaternion,
      pose.endQuaternion,
      eased,
    );
    spinRef.current.rotation.z = (1 - eased) * (Math.PI / 4);

    if (t < 1) invalidate();
  });

  return (
    <group ref={carrierRef}>
      <group ref={spinRef}>{children}</group>
    </group>
  );
};

const CameraDistance = ({ distance }) => {
  const { camera, invalidate } = useThree();
  useEffect(() => {
    camera.position.set(0, 0, distance);
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, distance, invalidate]);
  return null;
};

const OrbitContents = ({ layout, origin, reducedMotion }) => {
  const brass = useBrass();
  useEffect(() => () => brass.dispose(), [brass]);
  return (
    <>
      <Lights />
      <CameraDistance distance={layout.distance} />
      <Opening layout={layout} origin={origin} reducedMotion={reducedMotion}>
        <Wheel material={brass} activeKey={layout.active?.key} />
        {layout.sections.length > 0 && (
          <SectionRing
            key={layout.active.key}
            layout={layout}
            material={brass}
            reducedMotion={reducedMotion}
          />
        )}
      </Opening>
    </>
  );
};

export const OrbitScene = ({ layout, origin, reducedMotion }) => (
  <Canvas
    frameloop="demand"
    dpr={[1, 2]}
    gl={{ alpha: true }}
    camera={{
      fov: ORBIT_FOV,
      position: [0, 0, layout.distance],
      near: 0.1,
      far: 100,
    }}
  >
    <OrbitContents
      layout={layout}
      origin={origin}
      reducedMotion={reducedMotion}
    />
  </Canvas>
);

// Advances one notch a second, settling into each notch like a clock's escapement.
const Escapement = ({ reducedMotion, children }) => {
  const { clock, invalidate } = useThree();
  const groupRef = useRef(null);
  const ticks = useRef({ count: 0, startedAt: 0 });

  useEffect(() => {
    if (reducedMotion) return undefined;
    const id = setInterval(() => {
      ticks.current = {
        count: ticks.current.count + 1,
        startedAt: clock.getElapsedTime(),
      };
      invalidate();
    }, TICK_INTERVAL_MS);
    return () => clearInterval(id);
  }, [reducedMotion, clock, invalidate]);

  useFrame(() => {
    const { count, startedAt } = ticks.current;
    if (count === 0) return;
    const t = Math.min(1, (clock.getElapsedTime() - startedAt) / TICK_SECONDS);
    const eased = 1 - (1 - t) ** 3;
    groupRef.current.rotation.z = -(count - 1 + eased) * TICK_ANGLE;
    if (t < 1) invalidate();
  });

  return <group ref={groupRef}>{children}</group>;
};

const IconContents = ({ reducedMotion }) => {
  const brass = useBrass();
  useEffect(() => () => brass.dispose(), [brass]);
  return (
    <>
      <Lights />
      <group rotation={ICON_TILT}>
        <Escapement reducedMotion={reducedMotion}>
          <Wheel material={brass} weight={2.4} orbScale={1.5} />
        </Escapement>
      </group>
    </>
  );
};

export const WheelIcon = ({ reducedMotion }) => (
  <Canvas
    frameloop="demand"
    dpr={[1, 2]}
    gl={{ alpha: true }}
    camera={{ fov: 30, position: [0, 0, 9.2], near: 0.1, far: 50 }}
  >
    <IconContents reducedMotion={reducedMotion} />
  </Canvas>
);
