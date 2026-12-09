import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import * as THREE from "three";
import {
  equatorialDirection,
  localSiderealDegrees,
  observerLocation,
  skyRotation,
} from "../lib/sky/astronomy";
import { projectArt } from "../lib/sky/artProjection";

const DOME_RADIUS = 50;
const LINE_RADIUS = 49;
const ART_RADIUS = 48;
const GOLD = "#d4af37";
const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

// Resting view: facing south, a third of the way up the sky.
const REST_YAW = Math.PI;
const REST_PITCH = THREE.MathUtils.degToRad(35);
const POINTER_YAW = THREE.MathUtils.degToRad(4);
const POINTER_PITCH = THREE.MathUtils.degToRad(2.5);
const SCROLL_PITCH = THREE.MathUtils.degToRad(30);
const SETTLE_EPSILON = 1e-4;

const supportsWebGL = () => {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") || canvas.getContext("webgl"));
  } catch {
    return false;
  }
};

const useReducedMotion = () => {
  const [reduced, setReduced] = useState(
    () => window.matchMedia(REDUCED_MOTION_QUERY).matches,
  );
  useEffect(() => {
    const query = window.matchMedia(REDUCED_MOTION_QUERY);
    const update = () => setReduced(query.matches);
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return reduced;
};

// Development only: ?skyTime=<ISO date>&skyLat=<deg>&skyLon=<deg> shows the sky for a chosen time and
// place, so a constellation can be checked without waiting for it to rise.
const devSkyOverride = () => {
  if (!import.meta.env.DEV) return {};
  const params = new URLSearchParams(window.location.search);
  const time = params.get("skyTime");
  const latitude = params.get("skyLat");
  const longitude = params.get("skyLon");
  return {
    time: time ? new Date(time) : undefined,
    location: latitude && longitude ? { latitude: Number(latitude), longitude: Number(longitude) } : undefined,
  };
};

const useSkyOrientation = () => {
  const override = useMemo(devSkyOverride, []);
  const location = useMemo(() => override.location ?? observerLocation(), [override]);
  const [now, setNow] = useState(() => override.time ?? new Date());
  useEffect(() => {
    if (override.time) return undefined;
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, [override]);
  return useMemo(() => {
    const rotation = new THREE.Matrix4().setFromMatrix3(
      new THREE.Matrix3().fromArray(
        skyRotation(
          localSiderealDegrees(now, location.longitude),
          location.latitude,
        ),
      ),
    );
    return new THREE.Quaternion().setFromRotationMatrix(rotation);
  }, [now, location]);
};

const prepareTexture = (texture) => {
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
};

const Dome = () => {
  const { gl, invalidate } = useThree();
  const baseMap = prepareTexture(
    useLoader(THREE.TextureLoader, "/sky/starmap-4k.webp"),
  );
  const [map, setMap] = useState(baseMap);

  useEffect(() => {
    const wantsDetail =
      gl.capabilities.maxTextureSize >= 8192 &&
      window.innerWidth * window.devicePixelRatio >= 1920;
    if (!wantsDetail) return undefined;
    let cancelled = false;
    new THREE.TextureLoader().load("/sky/starmap-8k.webp", (texture) => {
      if (cancelled) return texture.dispose();
      setMap(prepareTexture(texture));
      invalidate();
    });
    return () => {
      cancelled = true;
    };
  }, [gl, invalidate]);

  // The NASA map is drawn for viewing from inside with RA increasing leftward; mirroring Z
  // makes the sphere's texture agree with equatorialDirection().
  return (
    <mesh scale={[1, 1, -1]}>
      <sphereGeometry args={[DOME_RADIUS, 128, 64]} />
      <meshBasicMaterial
        map={map}
        side={THREE.DoubleSide}
        toneMapped={false}
        depthWrite={false}
      />
    </mesh>
  );
};

const toSphere = ([ra, dec], radius) => equatorialDirection(ra, dec).map((value) => value * radius);

const ConstellationLines = ({ constellations }) => {
  const geometry = useMemo(() => {
    const points = [];
    for (const { lines } of constellations) {
      for (const line of lines) {
        for (let i = 0; i < line.length - 1; i++)
          points.push(
            ...toSphere(line[i], LINE_RADIUS),
            ...toSphere(line[i + 1], LINE_RADIUS),
          );
      }
    }
    return new THREE.BufferGeometry().setAttribute(
      "position",
      new THREE.Float32BufferAttribute(points, 3),
    );
  }, [constellations]);

  useEffect(() => () => geometry.dispose(), [geometry]);

  return (
    <lineSegments geometry={geometry}>
      <lineBasicMaterial
        color={GOLD}
        transparent
        opacity={0.28}
        toneMapped={false}
        depthWrite={false}
      />
    </lineSegments>
  );
};

const ConstellationArt = ({ art }) => {
  const { invalidate } = useThree();
  const [texture, setTexture] = useState(null);
  const geometry = useMemo(() => {
    const { positions, uvs, indices } = projectArt(art);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(
        positions.map((value) => value * ART_RADIUS),
        3,
      ),
    );
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    return geometry;
  }, [art]);

  useEffect(() => {
    let loaded;
    new THREE.TextureLoader().load(`/sky/${art.file}`, (result) => {
      loaded = prepareTexture(result);
      setTexture(loaded);
      invalidate();
    });
    return () => {
      loaded?.dispose();
      geometry.dispose();
    };
  }, [art, geometry, invalidate]);

  if (!texture) return null;
  return (
    <mesh geometry={geometry}>
      <meshBasicMaterial
        map={texture}
        color={GOLD}
        transparent
        opacity={art.style === "hevelius" ? 0.32 : 0.22}
        blending={THREE.AdditiveBlending}
        side={THREE.DoubleSide}
        toneMapped={false}
        depthWrite={false}
      />
    </mesh>
  );
};

const Constellations = () => {
  const [constellations, setConstellations] = useState([]);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/sky/constellations.json", { signal: controller.signal })
      .then((response) => response.json())
      .then(setConstellations)
      .catch(() => {});
    return () => controller.abort();
  }, []);

  return (
    <>
      <ConstellationLines constellations={constellations} />
      {constellations
        .filter((c) => c.art)
        .map((c) => (
          <ConstellationArt key={c.id} art={c.art} />
        ))}
    </>
  );
};

// Pointer tilts the view slightly; scrolling a page lifts the gaze toward the zenith.
const ObserverCamera = ({ reducedMotion }) => {
  const { camera, size, invalidate } = useThree();
  const target = useRef({ yaw: REST_YAW, pitch: REST_PITCH });
  const current = useRef({ yaw: REST_YAW, pitch: REST_PITCH });

  useEffect(() => {
    camera.fov = size.width < size.height ? 75 : 60;
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, size, invalidate]);

  useEffect(() => {
    if (reducedMotion) {
      target.current = { yaw: REST_YAW, pitch: REST_PITCH };
      current.current = { ...target.current };
      invalidate();
      return undefined;
    }
    let pointerX = 0;
    let pointerY = 0;
    const update = () => {
      const scrollable =
        document.documentElement.scrollHeight - window.innerHeight;
      const scrollProgress = scrollable > 0 ? window.scrollY / scrollable : 0;
      target.current = {
        yaw: REST_YAW - pointerX * POINTER_YAW,
        pitch:
          REST_PITCH + pointerY * POINTER_PITCH + scrollProgress * SCROLL_PITCH,
      };
      invalidate();
    };
    const onPointerMove = (event) => {
      pointerX = (event.clientX / window.innerWidth) * 2 - 1;
      pointerY = (event.clientY / window.innerHeight) * 2 - 1;
      update();
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("scroll", update, { passive: true });
    update();
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("scroll", update);
    };
  }, [reducedMotion, invalidate]);

  useFrame((_, delta) => {
    const ease = reducedMotion ? 1 : 1 - Math.exp(-delta * 3);
    const view = current.current;
    view.yaw += (target.current.yaw - view.yaw) * ease;
    view.pitch += (target.current.pitch - view.pitch) * ease;
    camera.rotation.set(view.pitch, view.yaw, 0, "YXZ");
    const settled =
      Math.abs(target.current.yaw - view.yaw) < SETTLE_EPSILON &&
      Math.abs(target.current.pitch - view.pitch) < SETTLE_EPSILON;
    if (!settled) invalidate();
  });

  return null;
};

const Sky = ({ reducedMotion }) => {
  const orientation = useSkyOrientation();
  return (
    <>
      <ObserverCamera reducedMotion={reducedMotion} />
      <group quaternion={orientation}>
        <Suspense fallback={null}>
          <Dome />
        </Suspense>
        <Constellations />
      </group>
    </>
  );
};

const SkyBackground = () => {
  const reducedMotion = useReducedMotion();
  const [webGL] = useState(supportsWebGL);
  if (!webGL) return null;

  return (
    <div className="fixed inset-0 z-0 pointer-events-none" aria-hidden="true">
      <Canvas
        frameloop="demand"
        dpr={[1, 1.5]}
        camera={{ position: [0, 0, 0], near: 0.1, far: 200 }}
      >
        <Sky reducedMotion={reducedMotion} />
      </Canvas>
    </div>
  );
};

export default SkyBackground;
