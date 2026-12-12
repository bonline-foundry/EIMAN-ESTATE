"use client";

import Image from "next/image";
import { motion, useInView } from "framer-motion";
import type { Transition } from "framer-motion";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { CSSProperties, PointerEvent as ReactPointerEvent, RefObject } from "react";
import { HITMAP, PEOPLE, PERSON, PLATE, TIMELINE, revealDuration, revealStart } from "./people-data";
import { SHAMIM_CHAIR, SHAMIM_LINES_VIEWBOX, SHAMIM_SIDES } from "./shamim-lines";
import type { Person, PersonId } from "./people-data";

/*
 * Studio lighting for the People stage.
 *
 * Every leader is a separate cut-out layer over a clean plate, so each one has its own
 * brightness, halo, floor spill and contact shadow. One shared "active" id drives the
 * photo and the name plates, in both directions (person -> name, name -> person).
 */

export type Phase = "dark" | "reveal" | "idle";

/* ---------- Shared active-person state ---------- */

export type Spotlight = {
  active: PersonId | null;
  /** Light this person (hover, focus). */
  focus: (id: PersonId) => void;
  /** Let the light go after a short grace, so moving from a body to its name does not flicker. */
  release: () => void;
  /** Tap: light this person, or restore everyone if already lit. */
  toggle: (id: PersonId) => void;
  clear: () => void;
};

const RELEASE_GRACE_MS = 240;

export function useSpotlight(): Spotlight {
  const [active, setActive] = useState<PersonId | null>(null);
  const timer = useRef<number | undefined>(undefined);

  const cancel = () => window.clearTimeout(timer.current);
  const focus = useCallback((id: PersonId) => {
    cancel();
    setActive(id);
  }, []);
  const release = useCallback(() => {
    cancel();
    timer.current = window.setTimeout(() => setActive(null), RELEASE_GRACE_MS);
  }, []);
  const toggle = useCallback((id: PersonId) => {
    cancel();
    setActive((a) => (a === id ? null : id));
  }, []);
  const clear = useCallback(() => {
    cancel();
    setActive(null);
  }, []);

  useEffect(() => {
    // Escape restores everyone; a tap outside the stage and the names does the same on touch.
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && clear();
    const onDown = (e: PointerEvent) => {
      if (e.pointerType === "mouse") return;
      if (!(e.target instanceof Element) || !e.target.closest("[data-spotlight-zone]")) clear();
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      cancel();
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [clear]);

  return { active, focus, release, toggle, clear };
}

/* ---------- Entrance phase (runs once, when the stage first enters the viewport) ---------- */

const noopSubscribe = () => () => {};

export function useRevealPhase(ref: RefObject<Element | null>, reduce: boolean | null, loaded: boolean): Phase {
  const inView = useInView(ref, { once: true, amount: 0.3 });
  const [done, setDone] = useState(false);
  // Hold the dark stage until every layer is decoded, so no person pops in mid-reveal.
  const start = inView && loaded;

  useEffect(() => {
    if (reduce || !start) return;
    const t = window.setTimeout(() => setDone(true), TIMELINE.interactiveAt * 1000);
    return () => window.clearTimeout(t);
  }, [start, reduce]);

  // The server cannot know the motion preference, so hydrate as "dark" and switch after,
  // otherwise React keeps the server's attributes (e.g. disabled name buttons).
  const hydrated = useSyncExternalStore(noopSubscribe, () => true, () => false);

  if (reduce && hydrated) return "idle";
  if (!start) return "dark";
  return done ? "idle" : "reveal";
}

/* ---------- Pointer hit-testing against the cut-out silhouettes ---------- */

type HitMap = { data: Uint8ClampedArray; w: number; h: number };
let hitMapLoad: Promise<HitMap> | null = null;

function loadHitMap(): Promise<HitMap> {
  hitMapLoad ??= new Promise((resolve, reject) => {
    const img = new window.Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) return reject(new Error("no 2d context"));
      ctx.drawImage(img, 0, 0);
      resolve({ data: ctx.getImageData(0, 0, canvas.width, canvas.height).data, w: canvas.width, h: canvas.height });
    };
    img.onerror = () => {
      hitMapLoad = null; // let a later mount try again
      reject(new Error("hit map failed to load"));
    };
    img.src = HITMAP;
  });
  return hitMapLoad;
}

/** Person under a point given in fractions of the photo, or null. Grey level n*50 = PEOPLE[n-1]. */
function personAt(map: HitMap, fx: number, fy: number): PersonId | null {
  if (fx < 0 || fx > 1 || fy < 0 || fy > 1) return null;
  const x = Math.round(fx * (map.w - 1));
  const y = Math.round(fy * (map.h - 1));
  const v = map.data[(y * map.w + x) * 4];
  const n = Math.round(v / 50);
  // Only exact label levels count; anything in between (a blended edge) is no one.
  if (Math.abs(v - n * 50) > 10) return null;
  return PEOPLE[n - 1]?.id ?? null;
}

/**
 * Pointer handlers for the element that holds the photo (sized exactly to the photo).
 * Mouse: hover lights the person under the cursor. Touch and pen: tap toggles.
 */
export function useStagePointer(boxRef: RefObject<HTMLElement | null>, spot: Spotlight, ready: boolean) {
  const map = useRef<HitMap | null>(null);
  const lastPointer = useRef<string>("mouse");

  useEffect(() => {
    let alive = true;
    loadHitMap()
      .then((m) => alive && (map.current = m))
      .catch(() => {
        // Without the map the names still drive the light; the photo just is not hoverable.
      });
    return () => {
      alive = false;
    };
  }, []);

  const hit = (e: ReactPointerEvent | React.MouseEvent) => {
    const box = boxRef.current;
    if (!box || !map.current) return null;
    const r = box.getBoundingClientRect();
    return personAt(map.current, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
  };
  // Name plates handle their own pointer events; ignore moves that are over them.
  const overName = (e: { target: EventTarget }) =>
    e.target instanceof Element && e.target.closest("[data-name-plate]") !== null;

  return {
    onPointerDown: (e: ReactPointerEvent) => {
      lastPointer.current = e.pointerType;
    },
    onPointerMove: (e: ReactPointerEvent) => {
      if (!ready || e.pointerType !== "mouse" || overName(e)) return;
      const id = hit(e);
      if (id) spot.focus(id);
      else spot.release();
    },
    onPointerLeave: (e: ReactPointerEvent) => {
      if (ready && e.pointerType === "mouse") spot.release();
    },
    onClick: (e: React.MouseEvent) => {
      if (!ready || lastPointer.current === "mouse" || overName(e)) return;
      const id = hit(e);
      if (id) spot.toggle(id);
      else spot.clear();
    },
  };
}

/* ---------- Looks ---------- */

const look = (brightness: number, contrast = 1, saturate = 1) =>
  `brightness(${brightness}) contrast(${contrast}) saturate(${saturate})`;

const LOOK = {
  /* Not there at all: the stage opens fully black. */
  hidden: { opacity: 0, filter: look(0.1, 1.1, 0.7) },
  lit: { opacity: 1, filter: look(1) },
  focus: { opacity: 1, filter: look(1.14, 1.08, 1.04) },
  dim: { opacity: 1, filter: look(0.34, 0.9, 0.7) },
};

/** Gentle in-out for light moving between people. */
const LIGHT_EASE = [0.45, 0, 0.25, 1] as const;
const SWAP: Transition = { duration: 0.55, ease: LIGHT_EASE };
/** Reduced motion: no entrance, and light changes are a short cross-fade only. */
const SWAP_REDUCED: Transition = { duration: 0.15 };

function personTarget(p: Person, phase: Phase, active: PersonId | null, swap: Transition) {
  if (phase === "dark") return { animate: LOOK.hidden, transition: { duration: 0 } };
  if (phase === "reveal") {
    // The person rises out of the black room: presence first, then the light comes up.
    // The room stays black behind them, so every pixel only gets brighter, never dips
    // back. One smooth light-up per person, no double flash.
    return {
      animate: LOOK.lit,
      transition: {
        // The seated leader is already outlined, so he is present at once (still dark) and
        // only his light rises, on the same curve the drawing fades on.
        opacity: { duration: revealDuration(p) * (p.order === 0 ? 0.15 : 0.6), delay: revealStart(p), ease: "easeOut" as const },
        filter: { duration: revealDuration(p), delay: revealStart(p), ease: "easeInOut" as const },
      },
    };
  }
  const state = active === null ? LOOK.lit : active === p.id ? LOOK.focus : LOOK.dim;
  return { animate: state, transition: swap };
}

/**
 * Halo and floor spill: only on the person the visitor lights. Not used in the entrance:
 * a glow that rises and then fades away again reads as a flicker on top of the reveal.
 */
function lightTarget(p: Person, phase: Phase, active: PersonId | null, swap: Transition) {
  if (phase !== "idle") return { animate: { opacity: 0 }, transition: { duration: 0 } };
  return { animate: { opacity: active === p.id ? 1 : 0 }, transition: swap };
}

const pct = (n: number) => `${(n * 100).toFixed(3)}%`;

/*
 * Keep every animated layer on its own compositor layer for its whole life. If Chrome
 * promotes a layer only while it animates, the image is re-rasterised at the start and
 * end of each animation and shifts by a sub-pixel, which reads as a flicker.
 */
const LAYER: CSSProperties = { willChange: "opacity, filter", transform: "translateZ(0)", backfaceVisibility: "hidden" };
const GLOW: CSSProperties = { willChange: "opacity", transform: "translateZ(0)" };

/** If an image never loads, start the show anyway after this long. */
const LOAD_FALLBACK_MS = 3500;

/** Calls onReady once, when the plate and all five cut-outs are decoded (or after a fallback). */
function useDecoded(onReady: () => void) {
  const pending = useRef(new Set<string>(["plate", ...PEOPLE.map((p) => p.id)]));
  const fired = useRef(false);
  const readyRef = useRef(onReady);
  useEffect(() => {
    readyRef.current = onReady;
  });
  const fire = useCallback(() => {
    if (fired.current) return;
    fired.current = true;
    readyRef.current();
  }, []);

  useEffect(() => {
    const t = window.setTimeout(fire, LOAD_FALLBACK_MS);
    return () => window.clearTimeout(t);
  }, [fire]);

  // One stable ref callback per image, so re-renders (every hover) do not decode again.
  // decode() waits for the load if needed and also resolves for images already cached.
  const refs = useRef(new Map<string, (el: HTMLImageElement | null) => void>());
  return (key: string) => {
    let ref = refs.current.get(key);
    if (!ref) {
      ref = (el) => {
        if (!el) return;
        const done = () => {
          pending.current.delete(key);
          if (pending.current.size === 0) fire();
        };
        el.decode().then(done, done);
      };
      refs.current.set(key, ref);
    }
    return ref;
  };
}

/* ---------- The lit photo ---------- */

/**
 * Plate, per-person lights and the five cut-outs. Fills its parent, which must be sized to
 * the photo's aspect ratio. Purely visual: pointer handling lives on the parent.
 */
export function LitPhoto({
  phase,
  active,
  plateSizes,
  edgeFade,
  alt,
  reduce,
  onReady,
}: {
  alt: string;
  onReady: () => void;
  reduce: boolean | null;
  phase: Phase;
  active: PersonId | null;
  plateSizes: string;
  edgeFade: string;
}) {
  const swap = reduce ? SWAP_REDUCED : SWAP;
  const decoded = useDecoded(onReady);
  // The room is darkened by a black veil (opacity only, composited) instead of a filter on
  // the full-screen plate, which would repaint the whole photo every frame.
  // Veil opacity v equals brightness(1 - v).
  // The room stays black while the people come out of the dark, and only lights up once
  // the last person is in. A room that brightens first would make each person appear as a
  // dark cut-out over it, which reads as a flicker.
  const veil =
    phase === "dark"
      ? { animate: { opacity: 1 }, transition: { duration: 0 } }
      : phase === "reveal"
        ? {
            animate: { opacity: [1, 1, 0] },
            transition: { duration: TIMELINE.interactiveAt, times: [0, TIMELINE.roomAt / TIMELINE.interactiveAt, 1], ease: "easeInOut" as const },
          }
        : { animate: { opacity: active ? 0.22 : 0 }, transition: swap };

  return (
    <div className="absolute inset-0 isolate" role="img" aria-label={alt}>
      {/* fetchPriority boosts the visible (LCP) image; the hidden layout's lazy image never loads. */}
      <Image ref={decoded("plate")} src={PLATE} alt="" fill fetchPriority="high" sizes={plateSizes} className="object-cover" />
      <motion.div className="absolute inset-0 bg-black" style={GLOW} initial={false} {...veil} />

      {PEOPLE.map((p) => {
        const b = p.box;
        const floor = b.top + b.height;
        const light = lightTarget(p, phase, active, swap);
        return (
          <div key={p.id}>
            {/* Contact shadow on the floor. Always there: it is invisible in the dark room and
                never fades in on its own, which would darken the floor during the reveal. */}
            <div
              className="absolute"
              style={{
                left: pct(b.left - b.width * 0.15),
                width: pct(b.width * 1.3),
                top: pct(floor - 0.03),
                height: pct(0.05),
                background: "radial-gradient(closest-side, rgba(0,0,0,0.55), rgba(0,0,0,0.2) 60%, transparent)",
                ...GLOW,
              }}
            />
            {/* Soft warm key light behind the body; reads as a rim glow around the silhouette. */}
            <motion.div
              className="absolute mix-blend-screen"
              style={{
                left: pct(b.left - b.width * 0.55),
                width: pct(b.width * 2.1),
                top: pct(b.top - b.height * 0.12),
                height: pct(b.height * 1.15),
                background:
                  "radial-gradient(closest-side, rgba(255,241,224,0.16), rgba(255,236,214,0.06) 55%, transparent)",
                ...GLOW,
              }}
              initial={false}
              {...light}
            />
            {/* Spill on the floor under the lit person; keeps the floor texture (screen blend). */}
            <motion.div
              className="absolute mix-blend-screen"
              style={{
                left: pct(b.left - b.width * 0.45),
                width: pct(b.width * 1.9),
                top: pct(floor - 0.035),
                height: pct(0.075),
                background: "radial-gradient(closest-side, rgba(255,238,218,0.09), transparent)",
                ...GLOW,
              }}
              initial={false}
              {...light}
            />
          </div>
        );
      })}

      {PEOPLE.map((p) => {
        const b = p.box;
        const t = personTarget(p, phase, active, swap);
        return (
          <motion.img
            key={p.id}
            ref={decoded(p.id)}
            src={p.src}
            alt=""
            draggable={false}
            decoding="async"
            className="absolute select-none"
            style={{ left: pct(b.left), top: pct(b.top), width: pct(b.width), height: pct(b.height), ...LAYER }}
            initial={false}
            {...t}
          />
        );
      })}

      {phase !== "idle" && <LeadDrawing phase={phase} />}

      <div aria-hidden className={`pointer-events-none absolute inset-0 ${edgeFade}`} />
    </div>
  );
}

/* ---------- Opening of the seated leader: floor glow, then line drawing (entrance only) ---------- */

const STROKE = "rgba(255,244,228,0.92)";
const DRAW_EASE = [0.65, 0, 0.35, 1] as const;

function drawLine(drawing: boolean, delay: number, duration: number) {
  return {
    initial: false as const,
    animate: drawing ? { pathLength: 1, opacity: 1 } : { pathLength: 0, opacity: 0 },
    transition: drawing
      ? { pathLength: { duration, delay, ease: DRAW_EASE }, opacity: { duration: 0.15, delay } }
      : { duration: 0 },
  };
}

/**
 * The seated leader's opening, on the black stage:
 * 1. a warm glow rises on the floor under his chair;
 * 2. a fine warm line draws his two sides (shoulders down, both at once) and the chair;
 * 3. he fills in inside the drawing while the lines fade, on the same curve his light
 *    comes up on, so the light hands over from line to photo without a flash.
 * The floor glow holds while he lights up, then hands over slowly (about 2s) to the room
 * light as the others and the room come up. Not rendered after the entrance, or with reduced motion.
 */
function LeadDrawing({ phase }: { phase: Phase }) {
  const b = PERSON.shamim.box;
  const t = TIMELINE;
  const on = phase === "reveal";
  const floor = b.top + b.height;
  const sideFor = t.strokeFor * 0.75;
  const chairSpan = t.strokeFor * 0.35; // chair lines start one after another, top to bottom
  const chairFor = t.strokeFor * 0.45;

  return (
    <>
      <motion.div
        aria-hidden
        className="pointer-events-none absolute mix-blend-screen"
        style={{
          left: pct(b.left - b.width * 0.35),
          width: pct(b.width * 1.7),
          top: pct(floor - 0.06),
          height: pct(0.1),
          background: "radial-gradient(closest-side, rgba(255,232,204,0.24), rgba(255,226,196,0.09) 50%, transparent)",
          ...GLOW,
        }}
        initial={false}
        animate={on ? { opacity: [0, 1, 1, 0] } : { opacity: 0 }}
        transition={
          on
            ? {
                duration: t.interactiveAt - t.glowAt,
                delay: t.glowAt,
                // Hands over to the room light slowly: from the moment he is fully lit to the end.
                times: [0, t.glowFor / (t.interactiveAt - t.glowAt), (t.leadAt + t.leadFor - t.glowAt) / (t.interactiveAt - t.glowAt), 1],
                ease: "easeInOut",
              }
            : { duration: 0 }
        }
      />
      <motion.svg
        aria-hidden
        viewBox={SHAMIM_LINES_VIEWBOX}
        preserveAspectRatio="none"
        className="pointer-events-none absolute overflow-visible"
        style={{
          left: pct(b.left),
          top: pct(b.top),
          width: pct(b.width),
          height: pct(b.height),
          filter: "drop-shadow(0 0 2px rgba(255,236,210,0.55))",
          ...GLOW,
        }}
        initial={false}
        // Lines fade on exactly the curve his light comes up on: no peak, no dip.
        animate={{ opacity: on ? 0 : 1 }}
        transition={on ? { duration: t.leadFor, delay: t.leadAt, ease: "easeInOut" } : { duration: 0 }}
        fill="none"
        stroke={STROKE}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {SHAMIM_SIDES.map((d, i) => (
          <motion.path key={i} d={d} vectorEffect="non-scaling-stroke" strokeWidth={1.4} {...drawLine(on, t.strokeAt, sideFor)} />
        ))}
        {SHAMIM_CHAIR.map((l, i) => (
          <motion.path
            key={i}
            d={l.d}
            vectorEffect="non-scaling-stroke"
            strokeWidth={1}
            strokeOpacity={0.85}
            {...drawLine(on, t.strokeAt + t.strokeFor * 0.3 + l.at * chairSpan, chairFor)}
          />
        ))}
      </motion.svg>
    </>
  );
}
