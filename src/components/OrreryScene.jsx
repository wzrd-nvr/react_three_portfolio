import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { SLOT_COUNT, pointAt, slotAngle } from "../lib/orbit";

const FALLBACK_BRASS = "#c39b48";
const FALLBACK_LIGHT = "#fff8e1";

const ROLL_SECONDS = 0.5;
const ROLL_ANGLE = Math.PI / 2.5;
const SECTION_FADE_RATE = 10;

const cssColor = (name, fallback) =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim() ||
  fallback;

// Brass that is lit from beyond the screen edge: softer and less mirror-like than polished metal,
// with an emissive rim that brightens on surfaces facing the light and fades with distance from it.
const createHaloBrass = ({ transparent = false, glow = 0 } = {}) => {
  const material = new THREE.MeshStandardMaterial({
    color: cssColor("--color-brass", FALLBACK_BRASS),
    metalness: 0.55,
    roughness: 0.45,
    envMapIntensity: 0.4,
    transparent,
    emissive: cssColor("--color-gold", FALLBACK_BRASS),
    emissiveIntensity: glow,
  });
  const uniforms = {
    haloOrigin: { value: new THREE.Vector3() },
    haloReach: { value: 600 },
    haloColor: {
      value: new THREE.Color(cssColor("--color-cream", FALLBACK_LIGHT)),
    },
  };
  material.userData.halo = uniforms;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec3 vHaloWorld;",
      )
      .replace(
        "#include <project_vertex>",
        "#include <project_vertex>\nvHaloWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
varying vec3 vHaloWorld;
uniform vec3 haloOrigin;
uniform float haloReach;
uniform vec3 haloColor;`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
vec2 toLight = haloOrigin.xy - vHaloWorld.xy;
float nearness = 1.0 - smoothstep(0.0, haloReach, length(toLight));
float rim = pow(1.0 - clamp(abs(normal.z), 0.0, 1.0), 1.5);
float facing = max(dot(normal.xy, normalize(toLight)), 0.0);
totalEmissiveRadiance += haloColor * nearness * (0.1 + rim * (0.25 + 0.75 * facing));`,
      );
  };
  return material;
};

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

const Tube = ({ points, closed, radius, material }) => {
  const geometry = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(points, closed);
    return new THREE.TubeGeometry(curve, points.length * 2, radius, 10, closed);
  }, [points, closed, radius]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh geometry={geometry} material={material} />;
};

const useHubSpace = (geometry) =>
  useMemo(() => {
    const { hub } = geometry;
    return (point) => new THREE.Vector3(point.x - hub.x, hub.y - point.y, 0);
  }, [geometry]);

const ellipsePoints = (geometry, toHub, rx, ry, from, to, count) =>
  Array.from({ length: count }, (_, i) =>
    toHub(pointAt(geometry, from + ((to - from) * i) / (count - 1), rx, ry)),
  );

const Wheel = ({ layout, material }) => {
  const { geometry, turn, active } = layout;
  const toHub = useHubSpace(geometry);
  const collar = geometry.phone ? 32 : 38;

  const rim = useMemo(
    () =>
      ellipsePoints(
        geometry,
        toHub,
        geometry.rx,
        geometry.ry,
        0,
        360,
        97,
      ).slice(0, 96),
    [geometry, toHub],
  );
  const innerRim = useMemo(
    () =>
      ellipsePoints(
        geometry,
        toHub,
        geometry.rx - 14,
        geometry.ry - 14,
        0,
        360,
        97,
      ).slice(0, 96),
    [geometry, toHub],
  );

  const spokes = Array.from({ length: SLOT_COUNT * 2 }, (_, j) => {
    const angle = slotAngle(j + turn);
    const orb = toHub(pointAt(geometry, angle, geometry.rx, geometry.ry));
    return {
      key: j,
      pageIndex: j % SLOT_COUNT,
      from: orb.clone().setLength(collar),
      orb,
    };
  });

  return (
    <group>
      <mesh material={material}>
        <sphereGeometry args={[geometry.phone ? 18 : 22, 32, 16]} />
      </mesh>
      <mesh material={material}>
        <torusGeometry args={[collar, 3.5, 12, 64]} />
      </mesh>
      <Tube points={rim} closed radius={4.5} material={material} />
      <Tube points={innerRim} closed radius={1.4} material={material} />
      {spokes.map((spoke) => (
        <group key={spoke.key}>
          <Rod
            from={spoke.from}
            to={spoke.orb}
            radius={1.8}
            material={material}
          />
          <mesh
            position={spoke.orb}
            scale={active?.index === spoke.pageIndex ? 1.35 : 1}
            material={material}
          >
            <sphereGeometry args={[geometry.orb, 32, 16]} />
          </mesh>
        </group>
      ))}
    </group>
  );
};

const SectionArc = ({ layout, reducedMotion }) => {
  const { invalidate } = useThree();
  const { geometry, sectionArc, sections } = layout;
  const toHub = useHubSpace(geometry);
  const material = useMemo(() => createHaloBrass({ transparent: true, glow: 0.35 }), []);
  useEffect(() => () => material.dispose(), [material]);
  const shown = useRef(reducedMotion ? 1 : 0);

  const arc = useMemo(
    () =>
      ellipsePoints(
        geometry,
        toHub,
        geometry.outer.rx,
        geometry.outer.ry,
        sectionArc.from,
        sectionArc.to,
        48,
      ),
    [geometry, toHub, sectionArc],
  );
  const strut = useMemo(
    () => ({
      from: toHub(
        pointAt(
          geometry,
          sectionArc.parent,
          geometry.rx + geometry.orb,
          geometry.ry + geometry.orb,
        ),
      ),
      to: toHub(
        pointAt(
          geometry,
          sectionArc.center,
          geometry.outer.rx,
          geometry.outer.ry,
        ),
      ),
    }),
    [geometry, toHub, sectionArc],
  );

  useFrame((state, delta) => {
    material.userData.halo.haloOrigin.value.copy(
      state.scene.userData.haloOrigin,
    );
    material.userData.halo.haloReach.value = state.scene.userData.haloReach;
    shown.current = reducedMotion
      ? 1
      : shown.current +
        (1 - shown.current) *
          (1 - Math.exp(-Math.min(delta, 0.25) * SECTION_FADE_RATE));
    if (shown.current > 0.995) shown.current = 1;
    material.opacity = shown.current;
    if (shown.current < 1) invalidate();
  });

  return (
    <group>
      <Rod from={strut.from} to={strut.to} radius={1} material={material} />
      <Tube points={arc} closed={false} radius={2} material={material} />
      {sections.map((section) => (
        <mesh key={section.id} position={toHub(section)} material={material}>
          <sphereGeometry args={[geometry.sectionOrb, 24, 12]} />
        </mesh>
      ))}
    </group>
  );
};

// The half-wheel rolls out from behind the screen edge: one turn-and-grow about the hub with an
// exponential ease-out.
const RollOut = ({ geometry, reducedMotion, children }) => {
  const { invalidate } = useThree();
  const carrierRef = useRef(null);
  const startedAt = useRef(null);
  const direction = geometry.phone ? 1 : -1;

  useFrame(({ clock }) => {
    startedAt.current ??= clock.getElapsedTime();
    const t = reducedMotion
      ? 1
      : Math.min(
          1,
          (clock.getElapsedTime() - startedAt.current) / ROLL_SECONDS,
        );
    const eased = t >= 1 ? 1 : 1 - 2 ** (-10 * t);
    const carrier = carrierRef.current;
    carrier.rotation.z = direction * (1 - eased) * ROLL_ANGLE;
    carrier.scale.setScalar(0.35 + 0.65 * eased);
    if (t < 1) invalidate();
  });

  const { hub, width, height } = geometry;
  return (
    <group
      ref={carrierRef}
      position={[hub.x - width / 2, height / 2 - hub.y, 0]}
    >
      {children}
    </group>
  );
};

const HaloScene = ({ layout, reducedMotion }) => {
  const { scene } = useThree();
  const { geometry } = layout;
  const brass = useMemo(() => createHaloBrass(), []);
  useEffect(() => () => brass.dispose(), [brass]);

  // The light sits beyond the edge behind the hub.
  const { origin, reach, lightDirection } = useMemo(() => {
    const { hub, width, height, rx } = geometry;
    const behind = rx * 0.35;
    const x = hub.x - width / 2 - (geometry.phone ? 0 : behind);
    const y = height / 2 - hub.y + (geometry.phone ? behind : 0);
    return {
      origin: new THREE.Vector3(x, y, 0),
      reach: Math.max(geometry.outer.rx, geometry.outer.ry) * 1.1,
      lightDirection: geometry.phone ? [0, 1, 0.6] : [-1, 0, 0.6],
    };
  }, [geometry]);

  scene.userData.haloOrigin = origin;
  scene.userData.haloReach = reach;
  brass.userData.halo.haloOrigin.value.copy(origin);
  brass.userData.halo.haloReach.value = reach;

  return (
    <>
      <RoomLight />
      <ambientLight intensity={0.25} />
      <directionalLight
        position={lightDirection}
        intensity={1.6}
        color={cssColor("--color-cream", FALLBACK_LIGHT)}
      />
      <directionalLight position={[0, 0, 1]} intensity={0.35} />
      <RollOut geometry={geometry} reducedMotion={reducedMotion}>
        <Wheel layout={layout} material={brass} />
        {layout.sectionArc && (
          <SectionArc
            key={layout.active.key}
            layout={layout}
            reducedMotion={reducedMotion}
          />
        )}
      </RollOut>
    </>
  );
};

export const OrbitScene = ({ layout, reducedMotion }) => (
  <Canvas
    orthographic
    frameloop="demand"
    dpr={[1, 2]}
    gl={{ alpha: true }}
    camera={{ zoom: 1, position: [0, 0, 1000], near: 1, far: 4000 }}
  >
    <HaloScene layout={layout} reducedMotion={reducedMotion} />
  </Canvas>
);
