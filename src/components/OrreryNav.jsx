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
import { PHONE_MAX_WIDTH, orbitLayout } from "../lib/orbit";
import { pageForPath } from "../lib/siteMap";
import { supportsWebGL } from "../lib/webgl";

const OrbitScene = lazy(() =>
  import("./OrreryScene").then((m) => ({ default: m.OrbitScene })),
);
const WheelIcon = lazy(() =>
  import("./OrreryScene").then((m) => ({ default: m.WheelIcon })),
);

const MENU_ID = "site-orbit";

// Phones dock the toggle at the bottom centre: above the home page's fixed sky credit, and close
// to the bottom edge elsewhere.
const PHONE_TOGGLE_BOTTOM = { home: 76, page: 16 };
const TOGGLE_SIZE = 44;
const TOGGLE_CLEARANCE = 16;

const LABEL_SIDE = {
  right: "left-full top-1/2 -translate-y-1/2 pl-1 text-left",
  left: "right-full top-1/2 -translate-y-1/2 pr-1 text-right",
  above: "bottom-full left-1/2 -translate-x-1/2 text-center max-md:-mb-2",
  below: "top-full left-1/2 -translate-x-1/2 text-center max-md:-mt-2",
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

const WheelGlyph = () => (
  <svg viewBox="-12 -12 24 24" className="size-full" aria-hidden="true">
    <g className="fill-none stroke-brass" strokeWidth="1.2">
      <circle r="8.5" />
      <circle r="2.6" />
      {Array.from({ length: 8 }, (_, i) => {
        const angle = (i * Math.PI) / 4;
        return (
          <line
            key={i}
            x1={2.6 * Math.cos(angle)}
            y1={2.6 * Math.sin(angle)}
            x2={8.5 * Math.cos(angle)}
            y2={8.5 * Math.sin(angle)}
          />
        );
      })}
    </g>
    <g className="fill-brass">
      {Array.from({ length: 8 }, (_, i) => {
        const angle = (i * Math.PI) / 4;
        return (
          <circle
            key={i}
            cx={8.5 * Math.cos(angle)}
            cy={8.5 * Math.sin(angle)}
            r="1.7"
          />
        );
      })}
    </g>
  </svg>
);

const CloseGlyph = () => (
  <svg viewBox="-12 -12 24 24" className="size-full" aria-hidden="true">
    <path d="M-5-5 5 5M5-5-5 5" className="stroke-cream" strokeWidth="1.2" />
  </svg>
);

const OrbLink = ({
  orb,
  label,
  to,
  href,
  current,
  small,
  showDot,
  onActivate,
  onNavigate,
  onPointerDown,
}) => {
  const color = current ? "text-gold" : small ? "text-ink" : "text-cream";
  const className =
    "group absolute -translate-1/2 rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold";
  const content = (
    <>
      {showDot && (
        <span className="absolute top-1/2 left-1/2 size-2.5 -translate-1/2 rounded-full bg-brass" />
      )}
      <span
        className={`absolute w-max leading-tight ${LABEL_SIDE[orb.side]} ${color} ${
          small
            ? "max-w-32 text-[0.8rem] max-md:max-w-24 max-md:text-[0.9rem]"
            : "text-[0.95rem] max-md:text-base"
        } max-md:py-3 [text-shadow:0_1px_3px_var(--color-space),0_0_1px_var(--color-space)] decoration-1 underline-offset-4 group-hover:underline group-focus-visible:underline`}
      >
        {label}
      </span>
    </>
  );
  const shared = {
    className,
    style: { left: orb.x, top: orb.y, width: orb.size, height: orb.size },
    onMouseEnter: onActivate,
    onFocus: onActivate,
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
  const [open, setOpen] = useState(false);
  const [activeKey, setActiveKey] = useState(null);
  const [origin, setOrigin] = useState(null);
  const toggleRef = useRef(null);
  const navRef = useRef(null);

  useHashScroll(reducedMotion);

  const currentPage = pageForPath(location.pathname);
  const toggleBottom =
    PHONE_TOGGLE_BOTTOM[location.pathname === "/" ? "home" : "page"];
  const reserveBottom =
    viewport.width < PHONE_MAX_WIDTH
      ? toggleBottom + TOGGLE_SIZE + TOGGLE_CLEARANCE
      : 0;
  const layout = useMemo(
    () => orbitLayout({ ...viewport, activeKey, reserveBottom }),
    [viewport, activeKey, reserveBottom],
  );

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
      setActiveKey(page.key);
      return;
    }
    close();
  };

  const close = useCallback(() => {
    setOpen(false);
    toggleRef.current?.focus({ preventScroll: true });
  }, []);

  const openMenu = () => {
    const rect = toggleRef.current.getBoundingClientRect();
    setOrigin({
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
      size: rect.width,
    });
    setActiveKey(currentPage?.key ?? null);
    setOpen(true);
  };

  useEffect(() => {
    setOpen(false);
  }, [location.key]);

  useEffect(() => {
    if (!open) return undefined;
    const nav = navRef.current;
    (
      nav.querySelector('[aria-current="page"]') ?? nav.querySelector("a[href]")
    )?.focus({
      preventScroll: true,
    });

    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        close();
        return;
      }
      if (event.key !== "Tab") return;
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
  }, [open, close]);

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
        onClick={open ? close : openMenu}
        style={{ "--toggle-bottom": `${toggleBottom}px` }}
        className="fixed top-1/2 left-2 z-110 size-14 -translate-y-1/2 cursor-pointer rounded-full bg-space/50 p-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold max-md:top-auto max-md:bottom-[calc(env(safe-area-inset-bottom)+var(--toggle-bottom))] max-md:left-1/2 max-md:size-11 max-md:-translate-x-1/2 max-md:translate-y-0"
      >
        {open ? (
          <CloseGlyph />
        ) : webGL ? (
          <Suspense fallback={<WheelGlyph />}>
            <WheelIcon reducedMotion={reducedMotion} />
          </Suspense>
        ) : (
          <WheelGlyph />
        )}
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
        {open && webGL && origin && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
          >
            <Suspense fallback={null}>
              <OrbitScene
                layout={layout}
                origin={origin}
                reducedMotion={reducedMotion}
              />
            </Suspense>
          </div>
        )}
        <ul
          className={`${fade} ${reveal} ${open ? "delay-300 motion-reduce:delay-0" : ""}`}
        >
          <li>
            <OrbLink
              orb={layout.hub}
              label={layout.hub.label}
              to={layout.hub.to}
              current={location.pathname === layout.hub.to}
              showDot={!webGL}
              onActivate={() => setActiveKey(null)}
              onNavigate={close}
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
                showDot={!webGL}
                onActivate={() => setActiveKey(page.key)}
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
                          showDot={!webGL}
                          onNavigate={close}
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
