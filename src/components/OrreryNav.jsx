import {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Link, useLocation } from "react-router-dom";
import usePrefersReducedMotion from "../hooks/usePrefersReducedMotion";
import useHashScroll from "../hooks/useHashScroll";
import {
  SPIN_SECONDS,
  SLOT_COUNT,
  orbitLayout,
  pointAt,
  slotAngle,
  turnToMiddle,
} from "../lib/orbit";
import { pageForPath } from "../lib/siteMap";
import { supportsWebGL } from "../lib/webgl";

const OrbitScene = lazy(() =>
  import("./OrreryScene").then((m) => ({ default: m.OrbitScene })),
);

const MENU_ID = "site-orbit";
const OPEN_INTENT_MS = 130;
const ACTIVATE_INTENT_MS = 140;
const HOVER_CLOSE_MS = 300;
const RAY_COUNT = 9;

const LABEL_SIDE = {
  right: "left-full top-1/2 -translate-y-1/2 pl-1.5 text-left",
  left: "right-full top-1/2 -translate-y-1/2 pr-1.5 text-right",
  below: "top-full left-1/2 -translate-x-1/2 text-center",
  center: "top-1/2 left-1/2 -translate-1/2 text-center",
};

const useViewport = () => {
  const read = () => ({ width: window.innerWidth, height: window.innerHeight });
  const [viewport, setViewport] = useState(read);
  useEffect(() => {
    const update = () => setViewport(read());
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);
  return viewport;
};

// Eases the displayed turn of the wheel toward the target turn, in whole-slot steps.
const useSpin = (target, reducedMotion) => {
  const [spin, setSpin] = useState(target);
  const spinRef = useRef(target);
  useEffect(() => {
    const from = spinRef.current;
    if (reducedMotion || from === target) {
      spinRef.current = target;
      setSpin(target);
      return undefined;
    }
    const startedAt = performance.now();
    let frame;
    const step = (now) => {
      const t = Math.min(1, (now - startedAt) / (SPIN_SECONDS * 1000));
      const eased = t >= 1 ? 1 : 1 - 2 ** (-10 * t);
      spinRef.current = from + (target - from) * eased;
      setSpin(spinRef.current);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target, reducedMotion]);
  const jumpTo = useCallback((value) => {
    spinRef.current = value;
    setSpin(value);
  }, []);
  return [spin, jumpTo];
};

const MenuGlyph = ({ open }) => (
  <svg viewBox="0 0 24 24" className="size-6" aria-hidden="true">
    <path
      d={open ? "M6 6 18 18M18 6 6 18" : "M4 7h16M4 12h16M4 17h16"}
      className="stroke-gold"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
  </svg>
);

// Light pouring in from beyond the edge behind the hub: a soft halo and a fan of faint rays.
const Halo = ({ layout, webGL, className }) => {
  const { geometry } = layout;
  const { hub, width, height, outer } = geometry;
  const reach = Math.max(outer.rx, outer.ry) * 1.15;
  const rays = Array.from({ length: RAY_COUNT }, (_, i) => {
    const center = 90 - (180 * (i + 0.5)) / RAY_COUNT;
    const half = 2.2 + (i % 3) * 1.4;
    const a = pointAt(geometry, center - half, reach, reach);
    const b = pointAt(geometry, center + half, reach, reach);
    return `M${hub.x} ${hub.y}L${a.x} ${a.y}L${b.x} ${b.y}Z`;
  });
  return (
    <svg
      aria-hidden="true"
      width={width}
      height={height}
      className={`pointer-events-none absolute inset-0 ${className}`}
    >
      <defs>
        <radialGradient
          id="orbit-halo"
          gradientUnits="userSpaceOnUse"
          cx={hub.x}
          cy={hub.y}
          r={reach}
        >
          <stop offset="0" stopColor="var(--color-cream)" stopOpacity="0.42" />
          <stop offset="0.3" stopColor="var(--color-gold)" stopOpacity="0.16" />
          <stop offset="1" stopColor="var(--color-gold)" stopOpacity="0" />
        </radialGradient>
        <radialGradient
          id="orbit-ray"
          gradientUnits="userSpaceOnUse"
          cx={hub.x}
          cy={hub.y}
          r={reach}
        >
          <stop offset="0" stopColor="var(--color-cream)" stopOpacity="0.1" />
          <stop offset="1" stopColor="var(--color-cream)" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width={width} height={height} fill="url(#orbit-halo)" />
      <g
        fill="url(#orbit-ray)"
        className="animate-ray-drift blur-[8px] motion-reduce:animate-none"
        style={{ transformOrigin: `${hub.x}px ${hub.y}px` }}
      >
        {rays.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
      {!webGL && <FallbackWheel layout={layout} />}
    </svg>
  );
};

const FallbackWheel = ({ layout }) => {
  const { geometry, turn } = layout;
  const { hub, rx, ry } = geometry;
  const spokes = Array.from({ length: SLOT_COUNT }, (_, j) =>
    pointAt(geometry, slotAngle(j + (turn % 1)), rx, ry),
  );
  return (
    <g className="stroke-brass fill-brass" strokeWidth="2">
      <ellipse cx={hub.x} cy={hub.y} rx={rx} ry={ry} fill="none" />
      {spokes.map((p, i) => (
        <g key={i}>
          <line x1={hub.x} y1={hub.y} x2={p.x} y2={p.y} />
          <circle cx={p.x} cy={p.y} r={geometry.orb * 0.7} />
        </g>
      ))}
    </g>
  );
};

const OrbLink = ({
  orb,
  label,
  to,
  href,
  current,
  small,
  onActivate,
  onHoverIntent,
  onHoverEnd,
  onNavigate,
  onPointerDown,
}) => {
  const color = current ? "text-gold" : small ? "text-ink" : "text-cream";
  const size = small
    ? "max-w-44 text-[0.8rem] max-md:max-w-22"
    : "text-[0.95rem] max-md:text-[0.85rem]";
  const content = (
    <span
      className={`absolute w-max leading-tight ${LABEL_SIDE[orb.side]} ${color} ${size} [text-shadow:0_1px_2px_var(--color-space),0_0_6px_var(--color-space)] decoration-1 underline-offset-4 group-hover:underline group-focus-visible:underline`}
    >
      {label}
    </span>
  );
  const shared = {
    className:
      "group absolute -translate-1/2 rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold",
    style: {
      left: orb.x,
      top: orb.y,
      width: orb.size,
      height: orb.size,
      opacity: orb.opacity,
    },
    onFocus: onActivate,
    onPointerEnter: onHoverIntent,
    onPointerLeave: onHoverEnd,
    onPointerDown,
  };
  if (href) {
    return (
      <a
        {...shared}
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        onClick={onNavigate}
      >
        {content}
      </a>
    );
  }
  return (
    <Link
      {...shared}
      to={to}
      aria-current={current ? "page" : undefined}
      onClick={onNavigate}
    >
      {content}
    </Link>
  );
};

const focusables = (nav, toggle) => [
  toggle,
  ...nav.querySelectorAll("a[href]"),
];

const OrreryNav = () => {
  const location = useLocation();
  const reducedMotion = usePrefersReducedMotion();
  const [webGL] = useState(supportsWebGL);
  const viewport = useViewport();
  // "hover" opens follow the pointer and close when it leaves; "pinned" opens stay until dismissed.
  const [mode, setMode] = useState(null);
  const open = mode !== null;
  const [activeKey, setActiveKey] = useState(null);
  const [turn, setTurn] = useState(0);
  const [spin, jumpSpin] = useSpin(turn, reducedMotion);
  const toggleRef = useRef(null);
  const navRef = useRef(null);
  const timers = useRef({});
  const spinLockUntil = useRef(0);
  const pointer = useRef({ x: 0, y: 0 });
  const hoverAnchor = useRef(null);

  useHashScroll(reducedMotion);

  const currentPage = pageForPath(location.pathname);
  const layout = useMemo(
    () => orbitLayout({ ...viewport, activeKey, turn: spin, targetTurn: turn }),
    [viewport, activeKey, spin, turn],
  );

  const clearTimer = (name) => {
    clearTimeout(timers.current[name]);
    delete timers.current[name];
  };
  useEffect(() => {
    const pending = timers.current;
    return () => Object.values(pending).forEach(clearTimeout);
  }, []);

  const activate = useCallback((page) => {
    setActiveKey(page.key);
    setTurn((current) => {
      const next = turnToMiddle(page.index, current);
      if (next !== current) {
        spinLockUntil.current = performance.now() + SPIN_SECONDS * 1000 + 100;
      }
      return next;
    });
  }, []);

  const close = useCallback(({ restoreFocus = true } = {}) => {
    setMode(null);
    if (restoreFocus) toggleRef.current?.focus({ preventScroll: true });
  }, []);

  const openMenu = (nextMode) => {
    const index = currentPage
      ? layout.pages.find((p) => p.key === currentPage.key).index
      : null;
    setActiveKey(currentPage?.key ?? null);
    const startTurn = index === null ? 0 : turnToMiddle(index, 0);
    jumpSpin(startTurn);
    setTurn(startTurn);
    setMode(nextMode);
  };

  // Mouse hover on a page orb raises it after a short dwell. Turning the wheel slides other orbs
  // under a resting pointer, so after a hover turn nothing else is raised until the turn settles
  // and the pointer has actually moved.
  useEffect(() => {
    if (!open) return undefined;
    const track = (event) => {
      pointer.current = { x: event.clientX, y: event.clientY };
    };
    document.addEventListener("pointermove", track);
    return () => document.removeEventListener("pointermove", track);
  }, [open]);
  const hoverIntent = (page) => (event) => {
    if (event.pointerType !== "mouse") return;
    pointer.current = { x: event.clientX, y: event.clientY };
    clearTimer("activate");
    timers.current.activate = setTimeout(() => {
      if (performance.now() < spinLockUntil.current) return;
      const anchor = hoverAnchor.current;
      if (
        anchor &&
        Math.hypot(pointer.current.x - anchor.x, pointer.current.y - anchor.y) < 8
      ) {
        return;
      }
      hoverAnchor.current = { ...pointer.current };
      if (page) activate(page);
      else setActiveKey(null);
    }, ACTIVATE_INTENT_MS);
  };
  const hoverEnd = () => clearTimer("activate");

  // On touch, the first tap on a page orb raises its sections and the second opens the page.
  // Keyboard and assistive-technology activation sends no pointerdown, so it always navigates.
  const previewOnTap = useRef(null);
  const armTouchPreview = (page) => (event) => {
    previewOnTap.current =
      event.pointerType !== "mouse" &&
      page.sections.length > 0 &&
      page.key !== activeKey
        ? page.key
        : null;
  };
  const selectPage = (page) => (event) => {
    if (event.detail > 0 && previewOnTap.current === page.key) {
      previewOnTap.current = null;
      event.preventDefault();
      activate(page);
      return;
    }
    close();
  };

  useEffect(() => {
    setMode(null);
  }, [location.key]);

  const pinned = mode === "pinned";
  useEffect(() => {
    if (!pinned) return undefined;
    const nav = navRef.current;
    (
      nav.querySelector('[aria-current="page"]') ?? nav.querySelector("a[href]")
    )?.focus({ preventScroll: true });
  }, [pinned]);

  useEffect(() => {
    if (!open) return undefined;
    const nav = navRef.current;
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        close();
        return;
      }
      if (event.key !== "Tab" || !pinned) return;
      const items = focusables(nav, toggleRef.current);
      const first = items[0];
      const last = items[items.length - 1];
      if (!items.includes(document.activeElement)) {
        event.preventDefault();
        first.focus();
      } else if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, pinned, close]);

  // A hover-opened wheel stays while the pointer is over the toggle or the wheel's reach.
  const { geometry, sectionArc } = layout;
  useEffect(() => {
    if (mode !== "hover") return undefined;
    const reachX = (sectionArc ? geometry.outer.rx : geometry.rx) + 220;
    const reachY = (sectionArc ? geometry.outer.ry : geometry.ry) + 60;
    const onPointerMove = (event) => {
      if (event.pointerType !== "mouse") return;
      const dx = (event.clientX - geometry.hub.x) / reachX;
      const dy = (event.clientY - geometry.hub.y) / reachY;
      const overToggle = toggleRef.current?.contains(event.target);
      if (overToggle || dx * dx + dy * dy <= 1) {
        clearTimer("close");
      } else if (!timers.current.close) {
        timers.current.close = setTimeout(() => {
          delete timers.current.close;
          close({ restoreFocus: false });
        }, HOVER_CLOSE_MS);
      }
    };
    document.addEventListener("pointermove", onPointerMove);
    return () => {
      document.removeEventListener("pointermove", onPointerMove);
      clearTimer("close");
    };
  }, [mode, geometry, sectionArc, close]);

  const reveal = open ? "opacity-100" : "opacity-0";
  const fade =
    "transition-opacity duration-300 ease-out-quart motion-reduce:transition-none";

  return (
    <>
      <button
        ref={toggleRef}
        type="button"
        aria-label="Site menu"
        aria-expanded={open}
        aria-controls={MENU_ID}
        onClick={() => {
          clearTimer("open");
          if (!open) openMenu("pinned");
          else if (mode === "hover") setMode("pinned");
          else close();
        }}
        onPointerEnter={(event) => {
          if (event.pointerType !== "mouse" || open) return;
          clearTimer("open");
          timers.current.open = setTimeout(() => {
            delete timers.current.open;
            openMenu("hover");
          }, OPEN_INTENT_MS);
        }}
        onPointerLeave={() => clearTimer("open")}
        className="fixed top-1/2 left-2 z-110 flex size-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-space/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold max-md:top-[calc(env(safe-area-inset-top)+8px)] max-md:left-1/2 max-md:-translate-x-1/2 max-md:translate-y-0"
      >
        <MenuGlyph open={open} />
      </button>

      <nav
        id={MENU_ID}
        ref={navRef}
        aria-label="Site"
        inert={!open}
        onClick={(event) => {
          if (event.target === event.currentTarget) close();
        }}
        className={`fixed inset-0 z-100 ${open ? "visible" : "invisible"}`}
      >
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 bg-space/90 ${fade} ${reveal}`}
        />
        <Halo layout={layout} webGL={webGL} className={`${fade} ${reveal}`} />
        {open && webGL && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
          >
            <Suspense fallback={null}>
              <OrbitScene layout={layout} reducedMotion={reducedMotion} />
            </Suspense>
          </div>
        )}
        <ul
          className={`${fade} ${reveal} ${open ? "delay-200 motion-reduce:delay-0" : ""}`}
        >
          <li>
            <OrbLink
              orb={layout.hub}
              label={layout.hub.label}
              to={layout.hub.to}
              current={location.pathname === layout.hub.to}
              onActivate={() => setActiveKey(null)}
              onHoverIntent={hoverIntent(null)}
              onHoverEnd={hoverEnd}
              onNavigate={() => close()}
            />
          </li>
          {layout.pages.map((page) => (
            <li key={page.key}>
              <OrbLink
                orb={page}
                label={page.label}
                to={page.to}
                href={page.href}
                current={page.key === currentPage?.key}
                onActivate={() => activate(page)}
                onHoverIntent={hoverIntent(page)}
                onHoverEnd={hoverEnd}
                onPointerDown={armTouchPreview(page)}
                onNavigate={selectPage(page)}
              />
              {page.key === layout.active?.key &&
                layout.sections.length > 0 && (
                  <ul aria-label={`${page.label} sections`}>
                    {layout.sections.map((section) => (
                      <li
                        key={section.id}
                        className={`${fade} starting:opacity-0`}
                      >
                        <OrbLink
                          orb={section}
                          label={section.label}
                          to={`${page.to}#${section.id}`}
                          small
                          onNavigate={() => close()}
                        />
                      </li>
                    ))}
                  </ul>
                )}
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
};

export default OrreryNav;
