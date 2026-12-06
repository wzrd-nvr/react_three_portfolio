import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useLoader, useThree } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import { subsolarPoint } from "../lib/sun";

const GLOBE_RADIUS = 1.5;
const SCENE_HALF_WIDTH = 1.9;
const CAMERA_DISTANCE = 8;

const AUTO_SPIN_SPEED = 0.12;
const IDLE_BEFORE_RESUME_MS = 6000;
const DRAG_RADIANS_PER_PIXEL = 0.006;
const INERTIA_DAMPING = 2.5;
const MAX_TILT = 1.0;
const INITIAL_TILT = 0.3;
// Opens on the afternoon side, so the evening terminator and its city lights sit in view.
const INITIAL_VIEW_EAST_OF_SUN = 50;
const SUN_REFRESH_SECONDS = 60;

const ATMOSPHERE_SCALE = 1.025;
const ATMOSPHERE_COLOR = new THREE.Color("#7fb4ff");
const MARKER_COLOR = "#d4af37";
const MARKER_RADIUS = 0.022;

const ROUTES = [
  { label: "About", path: "/about", lat: 33.749, lon: -84.388 },
  { label: "Projects", path: "/projects", lat: -1.2921, lon: 36.8219 },
  { label: "Goals", path: "/goals", lat: -33.8688, lon: 151.2093 },
  { label: "Resume", path: "/resume", lat: 51.5074, lon: -0.1278 },
  { label: "Contact", path: "/contact", lat: 35.6762, lon: 139.6503 },
  { label: "Trading", path: "/trading", lat: 37.7749, lon: -122.4194 },
  {
    label: "GitHub",
    url: "https://github.com/Lactoseandtolerance",
    lat: -22.9068,
    lon: -43.1729,
  },
  {
    label: "LinkedIn",
    url: "https://www.linkedin.com/in/angel-nivar-a00740275/",
    lat: 1.3521,
    lon: 103.8198,
  },
];

const INTRO_START_FRACTION = 0.55;
const INTRO_DURATION_MS = 1100;
const FLIGHT_DURATION_MS = 1000;
const FLIGHT_APPROACH = 0.8;
const BOUNCE_IN_MS = 550;
const BOUNCE_OUT_MS = 750;

// Matches the UV layout of THREE.SphereGeometry, so points line up with the equirectangular map.
const latLonToVector3 = (lat, lon, radius) => {
  const phi = THREE.MathUtils.degToRad(90 - lat);
  const theta = THREE.MathUtils.degToRad(lon + 180);
  return new THREE.Vector3(
    -radius * Math.sin(phi) * Math.cos(theta),
    radius * Math.cos(phi),
    radius * Math.sin(phi) * Math.sin(theta),
  );
};

// The globe's yaw that puts `lon` in front of the camera.
const yawFacing = (lon) => THREE.MathUtils.degToRad(-90 - lon);

const EARTH_VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalWorld;
  varying vec3 vPositionWorld;
  void main() {
    vUv = uv;
    vNormalWorld = normalize(mat3(modelMatrix) * normal);
    vec4 world = modelMatrix * vec4(position, 1.0);
    vPositionWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

// Day imagery lit by the real Sun, city lights on the night side, a soft twilight band at the
// terminator, and haze toward the limb.
const EARTH_FRAGMENT = /* glsl */ `
  uniform sampler2D dayMap;
  uniform sampler2D nightMap;
  uniform vec3 sunDirection;
  uniform vec3 atmosphereColor;
  varying vec2 vUv;
  varying vec3 vNormalWorld;
  varying vec3 vPositionWorld;
  void main() {
    vec3 normal = normalize(vNormalWorld);
    vec3 toCamera = normalize(cameraPosition - vPositionWorld);
    float sunCos = dot(normal, sunDirection);

    vec3 day = texture2D(dayMap, vUv).rgb;
    vec3 night = texture2D(nightMap, vUv).rgb;

    float daylight = clamp(sunCos * 1.15 + 0.05, 0.0, 1.0);
    float darkness = 1.0 - smoothstep(-0.18, 0.06, sunCos);
    vec3 color = day * daylight + night * darkness * 2.5;

    float limb = pow(1.0 - max(dot(normal, toCamera), 0.0), 3.0);
    color += atmosphereColor * limb * smoothstep(-0.25, 0.4, sunCos) * 0.35;

    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`;

const ATMOSPHERE_VERTEX = /* glsl */ `
  varying vec3 vNormalWorld;
  varying vec3 vPositionWorld;
  void main() {
    vNormalWorld = normalize(mat3(modelMatrix) * normal);
    vec4 world = modelMatrix * vec4(position, 1.0);
    vPositionWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

// Drawn on the back faces of a slightly larger shell. Seen from outside, those faces turn from
// edge-on at the shell's rim to limbCos where the line of sight grazes the globe, so the glow
// peaks at the planet's edge and fades to nothing at the top of the atmosphere.
const ATMOSPHERE_FRAGMENT = /* glsl */ `
  uniform vec3 sunDirection;
  uniform vec3 atmosphereColor;
  uniform float limbCos;
  varying vec3 vNormalWorld;
  varying vec3 vPositionWorld;
  void main() {
    vec3 normal = normalize(vNormalWorld);
    vec3 toCamera = normalize(cameraPosition - vPositionWorld);
    float depth = clamp(-dot(normal, toCamera) / limbCos, 0.0, 1.0);
    float lit = smoothstep(-0.35, 0.35, dot(normal, sunDirection));
    gl_FragColor = vec4(atmosphereColor, depth * depth * lit * 0.8);
    #include <colorspace_fragment>
  }
`;

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

const usePrefersReducedMotion = () => {
  const [reduced, setReduced] = useState(
    () => window.matchMedia?.(REDUCED_MOTION_QUERY).matches ?? false,
  );
  useEffect(() => {
    const query = window.matchMedia?.(REDUCED_MOTION_QUERY);
    if (!query) return undefined;
    const update = () => setReduced(query.matches);
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return reduced;
};

const easeInOutCubic = (t) =>
  t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
const easeOutCubic = (t) => 1 - (1 - t) ** 3;

// Owns the camera: rests at a distance that fits the screen, zooms out on arrival, and flies
// toward a marker on demand. `controllerRef.current.flyTo` is the entry point for markers.
const CameraRig = ({ controllerRef, busyRef, reducedMotion }) => {
  const { camera, size } = useThree();
  const look = useMemo(() => new THREE.Vector3(), []);
  const restPosition = useMemo(() => new THREE.Vector3(), []);
  const tween = useRef(null);

  // Narrow screens pull the camera back so the globe and its labels still fit horizontally.
  const restDistance = useMemo(() => {
    const halfFov = THREE.MathUtils.degToRad(camera.fov / 2);
    const aspect = size.width / size.height;
    return Math.max(
      CAMERA_DISTANCE,
      SCENE_HALF_WIDTH / (Math.tan(halfFov) * aspect),
    );
  }, [camera, size]);
  restPosition.set(0, 0, restDistance);

  const startTween = (toPosition, toLook, duration, ease, onComplete) => {
    tween.current = {
      fromPosition: camera.position.clone(),
      fromLook: look.clone(),
      toPosition,
      toLook,
      duration,
      ease,
      onComplete,
      startedAt: null,
    };
  };

  useEffect(() => {
    if (reducedMotion) return;
    camera.position.set(0, 0, restDistance * INTRO_START_FRACTION);
    startTween(
      restPosition.clone(),
      new THREE.Vector3(),
      INTRO_DURATION_MS,
      easeOutCubic,
    );
    // Only the first mount gets the intro zoom; resizes should not replay it.
  }, []);

  // Turning on reduced motion mid-flight jumps every pending tween to its end, so callbacks
  // still run: a marker flight still navigates and a bounce still releases busyRef.
  useEffect(() => {
    if (!reducedMotion) return;
    while (tween.current) {
      const active = tween.current;
      tween.current = null;
      camera.position.copy(active.toPosition);
      look.copy(active.toLook);
      camera.lookAt(look);
      active.onComplete?.();
    }
  }, [reducedMotion, camera, look]);

  controllerRef.current = {
    flyTo(target, { onArrive, returnAfter = false }) {
      if (busyRef.current) return;
      if (reducedMotion) {
        onArrive?.();
        return;
      }
      busyRef.current = true;
      const toPosition = camera.position.clone().lerp(target, FLIGHT_APPROACH);
      if (returnAfter) {
        startTween(
          toPosition,
          target.clone(),
          BOUNCE_IN_MS,
          easeInOutCubic,
          () =>
            startTween(
              restPosition.clone(),
              new THREE.Vector3(),
              BOUNCE_OUT_MS,
              easeInOutCubic,
              () => {
                busyRef.current = false;
                onArrive?.();
              },
            ),
        );
      } else {
        startTween(
          toPosition,
          target.clone(),
          FLIGHT_DURATION_MS,
          easeInOutCubic,
          onArrive,
        );
      }
    },
  };

  useFrame((state) => {
    const active = tween.current;
    if (!active) {
      camera.position.copy(restPosition);
      look.set(0, 0, 0);
      camera.lookAt(look);
      return;
    }
    active.startedAt ??= state.clock.elapsedTime;
    const progress = Math.min(
      ((state.clock.elapsedTime - active.startedAt) * 1000) / active.duration,
      1,
    );
    const eased = active.ease(progress);
    camera.position.lerpVectors(active.fromPosition, active.toPosition, eased);
    look.lerpVectors(active.fromLook, active.toLook, eased);
    camera.lookAt(look);
    if (progress === 1) {
      tween.current = null;
      active.onComplete?.();
    }
  });

  return null;
};

// A gold point on the surface with its route name above it. The label is a real button, so it
// works with keyboard and screen readers; it hides (and leaves the tab order) on the far side.
const Marker = ({ route, onSelect }) => {
  const dotRef = useRef();
  const labelRef = useRef();
  const scratch = useMemo(
    () => ({ world: new THREE.Vector3(), toCamera: new THREE.Vector3() }),
    [],
  );
  const position = useMemo(
    () => latLonToVector3(route.lat, route.lon, GLOBE_RADIUS),
    [route],
  );

  useFrame(({ camera }) => {
    const { world, toCamera } = scratch;
    dotRef.current.getWorldPosition(world);
    toCamera.subVectors(camera.position, world).normalize();
    const facing = world.normalize().dot(toCamera);
    const opacity = THREE.MathUtils.smoothstep(facing, 0.05, 0.3);
    const label = labelRef.current;
    if (!label) return;
    label.style.opacity = opacity.toFixed(3);
    label.style.visibility = opacity > 0.02 ? "visible" : "hidden";
  });

  const select = () =>
    onSelect(route, dotRef.current.getWorldPosition(new THREE.Vector3()));

  return (
    <group position={position}>
      <mesh ref={dotRef}>
        <sphereGeometry args={[MARKER_RADIUS, 16, 16]} />
        <meshBasicMaterial color={MARKER_COLOR} />
      </mesh>
      <Html zIndexRange={[9, 1]}>
        <button
          ref={labelRef}
          type="button"
          onClick={select}
          className="block -translate-x-1/2 -translate-y-[calc(100%+3px)] cursor-pointer whitespace-nowrap rounded-[2px] px-1.5 py-1 font-mono text-[0.8rem] leading-none text-cream [text-shadow:0_1px_2px_rgb(0_0_0/0.9)] transition-colors duration-200 ease-out-quart hover:text-gold focus-visible:text-gold focus-visible:outline focus-visible:outline-1 focus-visible:outline-gold"
        >
          {route.label}
        </button>
      </Html>
    </group>
  );
};

const useGlobeDrag = (globeRef, busyRef, reducedMotion, onInteract) => {
  const { gl } = useThree();
  const onInteractRef = useRef(onInteract);
  onInteractRef.current = onInteract;
  const motion = useRef({
    dragging: false,
    lastX: 0,
    lastY: 0,
    lastMoveAt: 0,
    lastInteractionAt: -Infinity,
    tiltVelocity: 0,
    spinVelocity: 0,
    autoSpin: reducedMotion ? 0 : AUTO_SPIN_SPEED,
  });

  useEffect(() => {
    if (!reducedMotion) return;
    const m = motion.current;
    m.autoSpin = 0;
    m.spinVelocity = 0;
    m.tiltVelocity = 0;
  }, [reducedMotion]);

  useEffect(() => {
    const canvas = gl.domElement;
    const m = motion.current;
    canvas.style.touchAction = "none";
    canvas.style.cursor = "grab";

    const rotateBy = (spin, tilt) => {
      const globe = globeRef.current;
      globe.rotation.y += spin;
      globe.rotation.x = THREE.MathUtils.clamp(
        globe.rotation.x + tilt,
        -MAX_TILT,
        MAX_TILT,
      );
    };

    const onDown = (event) => {
      if (busyRef.current) return;
      m.dragging = true;
      m.lastX = event.clientX;
      m.lastY = event.clientY;
      m.lastMoveAt = performance.now();
      m.tiltVelocity = 0;
      m.spinVelocity = 0;
      m.autoSpin = 0;
      canvas.setPointerCapture(event.pointerId);
      canvas.style.cursor = "grabbing";
    };

    const onMove = (event) => {
      if (!m.dragging) return;
      const now = performance.now();
      const seconds = Math.max((now - m.lastMoveAt) / 1000, 1 / 240);
      const spin = (event.clientX - m.lastX) * DRAG_RADIANS_PER_PIXEL;
      const tilt = (event.clientY - m.lastY) * DRAG_RADIANS_PER_PIXEL;
      rotateBy(spin, tilt);
      m.spinVelocity = THREE.MathUtils.lerp(
        m.spinVelocity,
        spin / seconds,
        0.5,
      );
      m.tiltVelocity = THREE.MathUtils.lerp(
        m.tiltVelocity,
        tilt / seconds,
        0.5,
      );
      m.lastX = event.clientX;
      m.lastY = event.clientY;
      m.lastMoveAt = now;
      m.lastInteractionAt = now;
      onInteractRef.current?.();
    };

    const onUp = (event) => {
      if (!m.dragging) return;
      m.dragging = false;
      const now = performance.now();
      // Holding still before letting go should drop the globe, not fling it.
      if (now - m.lastMoveAt > 80) {
        m.spinVelocity = 0;
        m.tiltVelocity = 0;
      }
      m.lastInteractionAt = now;
      if (canvas.hasPointerCapture(event.pointerId))
        canvas.releasePointerCapture(event.pointerId);
      canvas.style.cursor = "grab";
    };

    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onUp);
    return () => {
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
    };
  }, [gl, globeRef, busyRef]);

  useFrame((_, delta) => {
    const m = motion.current;
    const globe = globeRef.current;
    if (m.dragging || busyRef.current) return;

    const step = Math.min(delta, 1 / 30);
    globe.rotation.y += m.spinVelocity * step;
    globe.rotation.x = THREE.MathUtils.clamp(
      globe.rotation.x + m.tiltVelocity * step,
      -MAX_TILT,
      MAX_TILT,
    );
    const decay = Math.exp(-INERTIA_DAMPING * step);
    m.spinVelocity *= decay;
    m.tiltVelocity *= decay;

    const idle =
      performance.now() - m.lastInteractionAt > IDLE_BEFORE_RESUME_MS;
    const targetSpin = idle && !reducedMotion ? AUTO_SPIN_SPEED : 0;
    m.autoSpin = THREE.MathUtils.damp(m.autoSpin, targetSpin, 0.8, step);
    globe.rotation.y += m.autoSpin * step;
  });
};

const useEarthTextures = () => {
  const { gl } = useThree();
  const [day, night] = useLoader(THREE.TextureLoader, [
    "/earth/day-4096.webp",
    "/earth/night-4096.webp",
  ]);
  useMemo(() => {
    const anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
    for (const texture of [day, night]) {
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = anisotropy;
      texture.needsUpdate = true;
    }
  }, [day, night, gl]);
  return { day, night };
};

const GlobeScene = ({ onNavigate, onDeparture, onInteract }) => {
  const reducedMotion = usePrefersReducedMotion();
  const globeRef = useRef();
  const cameraRef = useRef();
  const busyRef = useRef(false);
  const textures = useEarthTextures();

  const sun = useRef({ local: new THREE.Vector3(), checkedAt: -Infinity });
  const initialSun = useMemo(() => subsolarPoint(), []);
  const initialRotation = useMemo(
    () => [
      INITIAL_TILT,
      yawFacing(initialSun.lon + INITIAL_VIEW_EAST_OF_SUN),
      0,
    ],
    [initialSun],
  );

  const uniforms = useMemo(
    () => ({
      earth: {
        dayMap: { value: textures.day },
        nightMap: { value: textures.night },
        sunDirection: { value: new THREE.Vector3(1, 0, 0) },
        atmosphereColor: { value: ATMOSPHERE_COLOR },
      },
      atmosphere: {
        sunDirection: { value: new THREE.Vector3(1, 0, 0) },
        atmosphereColor: { value: ATMOSPHERE_COLOR },
        limbCos: { value: Math.sqrt(1 - 1 / ATMOSPHERE_SCALE ** 2) },
      },
    }),
    [textures],
  );

  useGlobeDrag(globeRef, busyRef, reducedMotion, onInteract);

  // The Sun is fixed to the Earth's surface, so its direction turns with the globe.
  useFrame((state) => {
    const s = sun.current;
    if (state.clock.elapsedTime - s.checkedAt > SUN_REFRESH_SECONDS) {
      const { lat, lon } =
        s.checkedAt === -Infinity ? initialSun : subsolarPoint();
      s.local.copy(latLonToVector3(lat, lon, 1));
      s.checkedAt = state.clock.elapsedTime;
    }
    const world = uniforms.earth.sunDirection.value
      .copy(s.local)
      .applyQuaternion(globeRef.current.quaternion);
    uniforms.atmosphere.sunDirection.value.copy(world);
  });

  const handleSelect = (route, markerPosition) => {
    if (busyRef.current) return;
    onInteract?.();
    if (route.url) {
      // Opened inside the click so popup blockers allow it; the zoom is only a flourish.
      window.open(route.url, "_blank", "noopener,noreferrer");
      cameraRef.current.flyTo(markerPosition, { returnAfter: true });
      return;
    }
    onDeparture();
    cameraRef.current.flyTo(markerPosition, {
      onArrive: () => onNavigate(route.path),
    });
  };

  return (
    <>
      <CameraRig
        controllerRef={cameraRef}
        busyRef={busyRef}
        reducedMotion={reducedMotion}
      />

      <group ref={globeRef} rotation={initialRotation}>
        <mesh>
          <sphereGeometry args={[GLOBE_RADIUS, 96, 96]} />
          <shaderMaterial
            uniforms={uniforms.earth}
            vertexShader={EARTH_VERTEX}
            fragmentShader={EARTH_FRAGMENT}
          />
        </mesh>
        {ROUTES.map((route) => (
          <Marker key={route.label} route={route} onSelect={handleSelect} />
        ))}
      </group>

      <mesh scale={ATMOSPHERE_SCALE}>
        <sphereGeometry args={[GLOBE_RADIUS, 96, 96]} />
        <shaderMaterial
          uniforms={uniforms.atmosphere}
          vertexShader={ATMOSPHERE_VERTEX}
          fragmentShader={ATMOSPHERE_FRAGMENT}
          side={THREE.BackSide}
          transparent
          depthWrite={false}
        />
      </mesh>
    </>
  );
};

export default GlobeScene;
