"use client";

import { motion, useReducedMotion } from "framer-motion";
import { useRef, useState } from "react";
import type { CSSProperties, PointerEvent as ReactPointerEvent } from "react";
import { BackToHomeLink } from "@/components/BackToHome";
import { PEOPLE, PERSON, PHOTO_ASPECT, TIMELINE } from "./people-data";
import type { PersonId } from "./people-data";
import { PeopleCarousel } from "./people-carousel";
import { LitPhoto, useRevealPhase, useSpotlight, useStagePointer } from "./spotlight";
import type { Phase, Spotlight } from "./spotlight";

/*
 * People page: one cinematic "stage" built around a single studio group portrait.
 * On every screen the whole composition (title, intro, group, names) fits in one frame.
 *
 * The portrait is lit like a studio: on entry the seated leader comes out of the dark
 * first, then the four standing leaders one by one, then the names, then the title.
 * Hovering (or tapping) a person or their name lights that person and dims the rest.
 * See ./spotlight.tsx for the lighting and ./people-data.ts for the identity mapping.
 *
 * Wide screens (`wide-stage` variant: aspect >= 5:4, width >= 900, height >= 560):
 * the photo and its overlay text share one aspect-locked stage (3710 x 2254, the export
 * size of the mock and the photo), sized to the viewport height. Offsets and font sizes
 * are in container-query width units (cqw) measured from the 1855 x 1127 design
 * viewport, so the text stays registered to the people in the photo at any size.
 * 1cqw = 18.55px at the design size.
 *
 * Every other shape (phones, portrait tablets, short windows): a one-frame column.
 * Title and intro on top, names at the bottom, and the photo fills whatever height is
 * left, zoomed so the whole group fits that space (pure CSS, container query units).
 */

const PHOTO_ALT =
  "The Eiman Estates leadership team, five men in dark suits photographed together on a dark studio stage.";
const EASE = [0.16, 1, 0.3, 1] as const;

// Where the five people sit inside the photo (fractions of the 3710 x 2254 image): the
// union of their cut-out boxes, left shoulder to right shoulder, top of head to shoes.
const BODY = (() => {
  const l = Math.min(...PEOPLE.map((p) => p.box.left));
  const r = Math.max(...PEOPLE.map((p) => p.box.left + p.box.width));
  const t = Math.min(...PEOPLE.map((p) => p.box.top));
  const b = Math.max(...PEOPLE.map((p) => p.box.top + p.box.height));
  return { w: r - l, h: b - t, cx: (l + r) / 2, cy: (t + b) / 2 };
})();

/** Phones: the group spans the screen with exactly this gap to each screen edge. */
const SIDE_GAP_PX = 12;
/** Most of the photo slot's height the group may take (it may reach a little into the
    floor area under the names, never up into the intro). */
const MAX_SLOT_FILL = 1.0;

type Align = "left" | "center" | "right";
type Plate = { id: PersonId; align: Align };

// Plates align toward the group's center axis: outer plates point inward,
// the middle plate is centered. The text edges form a symmetric shape under the photo.
const ROW_ONE: Plate[] = [
  { id: "tareq", align: "right" },
  { id: "shamim", align: "center" },
  { id: "rokibul", align: "left" },
];
const ROW_TWO: Plate[] = [
  { id: "masum", align: "right" },
  { id: "asadur", align: "left" },
];

const INTRO =
  "Eiman Estates Ltd. is formed and governed by an eclectic mix of industry dignitaries. Their collective years of experience and profound sense of judgement are always there to guide you through this journey of investment partnership.";

const ALIGN_CLASS: Record<Align, string> = {
  left: "justify-self-start text-left",
  center: "justify-self-center text-center",
  right: "justify-self-end text-right",
};

const HAIRLINE_BG = "bg-[linear-gradient(90deg,transparent,rgba(255,255,255,0.22),transparent)]";

/* Entrance helpers: everything waits in the dark until the stage's reveal starts. */
function enter(phase: Phase, delay: number, y = 16) {
  return {
    initial: false as const,
    animate: phase === "dark" ? { opacity: 0, y } : { opacity: 1, y: 0 },
    transition: phase === "reveal" ? { duration: 1.1, delay, ease: EASE } : { duration: 0 },
  };
}

function NamePlate({
  plate,
  index,
  phase,
  spot,
  className = "",
  nameStyle,
  roleStyle,
  nameClass = "",
  roleClass = "",
}: {
  plate: Plate;
  index: number;
  phase: Phase;
  spot: Spotlight;
  className?: string;
  nameStyle?: CSSProperties;
  roleStyle?: CSSProperties;
  nameClass?: string;
  roleClass?: string;
}) {
  const person = PERSON[plate.id];
  const ready = phase === "idle";
  const pointer = useRef<string>("mouse");
  const state = spot.active === null ? "idle" : spot.active === plate.id ? "on" : "off";
  const isMouse = (e: ReactPointerEvent) => e.pointerType === "mouse";

  return (
    <motion.li className={className} {...enter(phase, TIMELINE.namesAt + index * TIMELINE.namesGap, 10)}>
      <button
        type="button"
        data-name-plate
        data-spotlight-zone
        aria-pressed={state === "on"}
        disabled={!ready}
        onPointerDown={(e) => (pointer.current = e.pointerType)}
        onPointerEnter={(e) => ready && isMouse(e) && spot.focus(plate.id)}
        onPointerLeave={(e) => ready && isMouse(e) && spot.release()}
        // Keyboard focus only: a tap or click also focuses the button, and must not double-toggle.
        onFocus={(e) => ready && e.currentTarget.matches(":focus-visible") && spot.focus(plate.id)}
        onBlur={() => ready && spot.release()}
        onClick={(e) => {
          // Mouse already lit the person on hover. Touch, pen and keyboard (detail 0) toggle.
          if (ready && (e.detail === 0 || pointer.current !== "mouse")) spot.toggle(plate.id);
        }}
        className={`relative block cursor-pointer bg-transparent p-0 [text-align:inherit] text-inherit transition-opacity duration-500 ease-in-out focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-4 focus-visible:outline-white/70 disabled:cursor-default ${
          state === "off" ? "opacity-40" : "opacity-100"
        }`}
      >
        <span className={`block font-sans font-bold uppercase leading-[1.4] tracking-[0.08em] text-velora-cream ${nameClass}`} style={nameStyle}>
          {person.name}
        </span>
        <span
          className={`mt-[0.15em] block font-sans font-normal uppercase leading-[1.4] tracking-[0.12em] transition-colors duration-500 ${
            state === "on" ? "text-white" : "text-white/85"
          } ${roleClass}`}
          style={roleStyle}
        >
          {person.role}
        </span>
        {/* Selection marker, so the active name is not shown by brightness alone. Absolute: no layout shift. */}
        <span
          aria-hidden
          className={`pointer-events-none absolute inset-x-0 -bottom-[0.45em] h-px origin-center bg-white/60 transition-transform duration-500 ease-in-out ${
            state === "on" ? "scale-x-100" : "scale-x-0"
          }`}
        />
      </button>
    </motion.li>
  );
}

/* Fading 1px rule that frames the name block (not part of the photo). */
function Hairline({
  width,
  delay,
  phase,
  className = "",
}: {
  width: string;
  delay: number;
  phase: Phase;
  className?: string;
}) {
  return (
    <motion.div
      aria-hidden
      initial={false}
      animate={phase === "dark" ? { scaleX: 0, opacity: 0 } : { scaleX: 1, opacity: 1 }}
      transition={phase === "reveal" ? { duration: 1.4, delay, ease: EASE } : { duration: 0 }}
      className={`mx-auto h-px shrink-0 ${HAIRLINE_BG} ${className}`}
      style={{ width }}
    />
  );
}

function WideStage({ reduce, spot }: { reduce: boolean | null; spot: Spotlight }) {
  const sectionRef = useRef<HTMLElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const [loaded, setLoaded] = useState(false);
  const phase = useRevealPhase(sectionRef, reduce, loaded);
  const pointer = useStagePointer(boxRef, spot, phase === "idle");
  const nameSize = { fontSize: "max(11px, 0.647cqw)" };
  const roleSize = { fontSize: "max(10px, 0.593cqw)" };

  return (
    <section
      ref={sectionRef}
      aria-labelledby="people-title"
      className="relative hidden overflow-hidden bg-people-stage wide-stage:block"
      // Exactly one viewport tall: the whole composition fits on screen without scrolling.
      // Wider screens get black margins (the photo edges already fade to black), narrower ones crop the sides.
      style={{ height: "max(100dvh, 560px)" }}
    >
      <div
        ref={boxRef}
        data-spotlight-zone
        className="absolute left-1/2 top-0 h-full -translate-x-1/2 [container-type:inline-size]"
        style={{ aspectRatio: `${PHOTO_ASPECT}` }}
        {...pointer}
      >
        <LitPhoto
          alt={PHOTO_ALT}
          reduce={reduce}
          onReady={() => setLoaded(true)}
          phase={phase}
          active={spot.active}
          plateSizes="(min-aspect-ratio: 5/4) 165vh, 100vw"
          // Soften the photo's left/right edges into the stage colour when margins show.
          edgeFade="bg-[linear-gradient(90deg,var(--people-stage)_0%,transparent_6%,transparent_94%,var(--people-stage)_100%)]"
        />

        {/* Title + intro. Title line box top at y 205 of 1127 (cap top 218.5). */}
        <div className="relative z-10 flex flex-col items-center px-6 text-center" style={{ paddingTop: "11.05cqw" }}>
          <motion.h1
            id="people-title"
            {...enter(phase, TIMELINE.titleAt)}
            className="font-serif font-light leading-[1.1] text-white"
            style={{ fontSize: "max(40px, 3.45cqw)" }}
          >
            People
          </motion.h1>
          <motion.p
            {...enter(phase, TIMELINE.titleAt + 0.15)}
            className="font-serif font-light leading-[1.444] text-white"
            style={{ fontSize: "max(15px, 0.97cqw)", maxWidth: "46em", marginTop: "1.27cqw" }}
          >
            {INTRO}
          </motion.p>
        </div>

        {/* Name block. First hairline at y 922.5 of 1127, on the floor line under the group. */}
        <div className="absolute inset-x-0 z-10" style={{ top: "49.73cqw" }}>
          <Hairline width="34.4cqw" delay={TIMELINE.namesAt - 0.2} phase={phase} />

          <ul className="mx-auto grid w-max grid-cols-[1fr_auto_1fr] items-start" style={{ columnGap: "4.85cqw", paddingTop: "1.19cqw" }}>
            {ROW_ONE.map((p, i) => (
              <NamePlate key={p.id} plate={p} index={i} phase={phase} spot={spot} className={ALIGN_CLASS[p.align]} nameStyle={nameSize} roleStyle={roleSize} />
            ))}
          </ul>

          {/* Two equal columns keep the gap between the two plates on the center axis. */}
          <ul className="grid grid-cols-2 items-start" style={{ columnGap: "4.53cqw", marginTop: "1.37cqw" }}>
            {ROW_TWO.map((p, i) => (
              <NamePlate key={p.id} plate={p} index={ROW_ONE.length + i} phase={phase} spot={spot} className={ALIGN_CLASS[p.align]} nameStyle={nameSize} roleStyle={roleSize} />
            ))}
          </ul>

          <div style={{ marginTop: "1.16cqw" }}>
            <Hairline width="22.1cqw" delay={TIMELINE.namesAt} phase={phase} />
          </div>
        </div>
      </div>
    </section>
  );
}

function FrameStage({ reduce, spot }: { reduce: boolean | null; spot: Spotlight }) {
  const sectionRef = useRef<HTMLElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const [loaded, setLoaded] = useState(false);
  const phase = useRevealPhase(sectionRef, reduce, loaded);
  const pointer = useStagePointer(boxRef, spot, phase === "idle");
  // Image width that zooms the group to span the screen, 12px from each edge. Only when
  // the slot is too short for that (small or landscape-ish screens, tablets) does its
  // height limit the zoom instead, so heads never run into the intro.
  const fillWidth = `calc((100cqw - ${2 * SIDE_GAP_PX}px) * ${(1 / BODY.w).toFixed(4)})`;
  const fitWidth = `min(${fillWidth}, ${((MAX_SLOT_FILL * 100 * PHOTO_ASPECT) / BODY.h).toFixed(2)}cqh)`;
  // Height the group takes at full phone width (plus a little air), used as the slot's
  // minimum on phones: a short screen scrolls a little rather than shrinking the group.
  const phoneSlot = `calc((100vw - ${2 * SIDE_GAP_PX}px) * ${((BODY.h / BODY.w / PHOTO_ASPECT) * 1.04).toFixed(4)})`;

  return (
    <section
      ref={sectionRef}
      aria-labelledby="people-title-frame"
      // Bottom space clears the floating music / social buttons (bottom-right, 48px).
      className="relative flex min-h-[100dvh] flex-col sm:h-[100dvh] sm:min-h-[540px] overflow-hidden bg-people-stage pb-[max(76px,env(safe-area-inset-bottom))] pt-[106px] wide-stage:hidden md:pb-[max(20px,env(safe-area-inset-bottom))] lg:pt-[136px]"
    >
      {/* Title row shares the height of the Back link row, so it sits beside it. */}
      <div className="relative z-10 flex shrink-0 flex-col items-center px-6 text-center">
        <motion.h1
          id="people-title-frame"
          {...enter(phase, TIMELINE.titleAt)}
          className="font-serif text-[clamp(34px,11vw,56px)] font-light leading-[1.1] text-white [@media(max-height:620px)]:text-[30px]"
        >
          People
        </motion.h1>
        <motion.p
          {...enter(phase, TIMELINE.titleAt + 0.15)}
          className="mt-[clamp(10px,2.2vh,24px)] max-w-[23em] font-serif text-[clamp(13px,3.4vw,16px)] font-light leading-[1.5] text-white [@media(max-height:620px)]:text-[13px] [@media(max-height:620px)]:leading-[1.4]"
        >
          {INTRO}
        </motion.p>
      </div>

      {/* This slot takes the remaining height; the group is scaled to fit it and centered.
          The photo is not clipped to the slot: it continues behind the title and the names
          (as on wide screens), so there is no visible photo edge and no fade over the image.
          The section's overflow-hidden is the only clip. */}
      {/* Phones: always zoomed to the 12px side gaps (slot at least the group's height).
          Larger frames: the group fits whatever height is left (min of width and height). */}
      <div
        className="relative mt-[clamp(8px,2vh,28px)] min-h-[var(--phone-slot)] w-full flex-1 [container-type:size] sm:min-h-[96px]"
        style={{ "--phone-slot": phoneSlot, "--fill-w": fillWidth, "--fit-w": fitWidth } as CSSProperties}
      >
        <div
          ref={boxRef}
          data-spotlight-zone
          className="absolute left-1/2 top-1/2 w-[var(--fill-w)] sm:w-[var(--fit-w)]"
          style={{
            aspectRatio: `${PHOTO_ASPECT}`,
            transform: `translate(-${(BODY.cx * 100).toFixed(3)}%, -${(BODY.cy * 100).toFixed(3)}%)`,
          }}
          {...pointer}
        >
          <LitPhoto
            alt={PHOTO_ALT}
            reduce={reduce}
            onReady={() => setLoaded(true)}
            phase={phase}
            active={spot.active}
            plateSizes="(max-width: 900px) 340vw, 200vw"
            // Fade only the photo's own outer edges (empty floor and backdrop, never the people),
            // so no seam shows where the photo ends on narrow phones.
            edgeFade="bg-[linear-gradient(0deg,var(--people-stage)_0%,transparent_12%),linear-gradient(90deg,var(--people-stage)_0%,transparent_4%,transparent_96%,var(--people-stage)_100%)]"
          />
        </div>
      </div>

      {/* One leader at a time, linked to the photo's spotlight. */}
      <PeopleCarousel phase={phase} spot={spot} reduce={reduce} />
    </section>
  );
}

export default function PeoplePage() {
  const reduce = useReducedMotion();
  const spot = useSpotlight();
  return (
    <main className="relative bg-people-stage">
      {/* Same spot as the shared link on other inner pages (header gutter, 36px under the header),
          overlaid instead of in flow so the stage starts at the top of the page. */}
      <BackToHomeLink className="absolute left-6 top-[106px] z-20 max-md:hidden !text-white focus-visible:!outline-white lg:left-10 lg:top-[136px]" />
      <WideStage reduce={reduce} spot={spot} />
      <FrameStage reduce={reduce} spot={spot} />
    </main>
  );
}
