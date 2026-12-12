"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useRef, useState } from "react";
import type { KeyboardEvent, PointerEvent as ReactPointerEvent } from "react";
import { PEOPLE, TIMELINE } from "./people-data";
import type { PersonId } from "./people-data";
import type { Phase, Spotlight } from "./spotlight";

/*
 * Phones and portrait tablets: one leader at a time under the group photo, with round
 * previous / next buttons and a dot pager. The carousel and the photo share the spotlight:
 * paging lights the shown person, tapping a person in the photo shows their name here.
 */

const EASE = [0.16, 1, 0.3, 1] as const;
const SWIPE_PX = 40;

function Chevron({ dir }: { dir: "prev" | "next" }) {
  // Same glyph as the site's other slider controls (BorgoResort).
  return (
    <svg aria-hidden className="h-3.5 w-3.5" viewBox="0 0 16 16" fill="none">
      <path
        d={dir === "prev" ? "M10 2L4 8l6 6" : "M6 2l6 6-6 6"}
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const ARROW =
  "flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-dark-green bg-dark-green/15 text-velora-cream transition-[background-color,transform,opacity] duration-300 ease-out hover:bg-dark-green/40 active:scale-[0.96] focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-velora-cream/70 disabled:cursor-default disabled:opacity-40";

export function PeopleCarousel({
  phase,
  spot,
  reduce,
}: {
  phase: Phase;
  spot: Spotlight;
  reduce: boolean | null;
}) {
  const ready = phase === "idle";
  const [selected, setSelected] = useState<PersonId>("shamim"); // the seated leader is shown first
  const [dir, setDir] = useState<1 | -1>(1);
  const [seenActive, setSeenActive] = useState(spot.active);
  const swipe = useRef({ x: 0, y: 0 });
  const swiped = useRef(false);

  // A person tapped (or hovered) in the photo becomes the shown name. Adjusting state
  // during render, React's pattern for following a changing prop without an effect.
  if (spot.active !== seenActive) {
    setSeenActive(spot.active);
    if (spot.active && spot.active !== selected) {
      const from = PEOPLE.findIndex((p) => p.id === selected);
      const to = PEOPLE.findIndex((p) => p.id === spot.active);
      setDir(to > from ? 1 : -1);
      setSelected(spot.active);
    }
  }

  const index = PEOPLE.findIndex((p) => p.id === selected);
  const person = PEOPLE[index];

  const show = (to: number, d: 1 | -1) => {
    if (!ready) return;
    const next = PEOPLE[(to + PEOPLE.length) % PEOPLE.length];
    setDir(d);
    setSelected(next.id);
    spot.focus(next.id);
  };
  const step = (d: 1 | -1) => show(index + d, d);

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    step(e.key === "ArrowLeft" ? -1 : 1);
  };
  const onPointerDown = (e: ReactPointerEvent) => {
    swipe.current = { x: e.clientX, y: e.clientY };
  };
  const onPointerUp = (e: ReactPointerEvent) => {
    const dx = e.clientX - swipe.current.x;
    if (
      Math.abs(dx) > SWIPE_PX &&
      Math.abs(dx) > Math.abs(e.clientY - swipe.current.y)
    ) {
      // A mouse drag ends with a click on the name; that click must not toggle the light.
      swiped.current = true;
      step(dx < 0 ? 1 : -1);
    }
  };

  const slide = reduce ? 0 : 28;
  const lit = spot.active === person.id;

  return (
    <motion.div
      data-spotlight-zone
      role="region"
      aria-roledescription="carousel"
      aria-label="Leadership team"
      onKeyDown={onKeyDown}
      initial={false}
      animate={phase === "dark" ? { opacity: 0, y: 10 } : { opacity: 1, y: 0 }}
      transition={
        phase === "reveal"
          ? { duration: 1.1, delay: TIMELINE.namesAt, ease: EASE }
          : { duration: 0 }
      }
      className="relative z-10 mx-auto w-full max-w-[440px] shrink-0 px-5"
    >
      <div className="grid grid-cols-[44px_minmax(0,1fr)_44px] items-center gap-3">
        <button
          type="button"
          aria-label="Previous person"
          disabled={!ready}
          onClick={() => step(-1)}
          className={ARROW}
        >
          <Chevron dir="prev" />
        </button>

        {/* Fixed height (two name lines plus the role) so paging never shifts the layout. */}
        <div
          aria-live="polite"
          className="relative h-[clamp(64px,17vw,76px)] touch-pan-y select-none overflow-hidden"
          onPointerDown={onPointerDown}
          onPointerUp={onPointerUp}
        >
          {/* One stable button, so keyboard focus survives paging; only its text slides. */}
          <button
            type="button"
            aria-pressed={lit}
            disabled={!ready}
            onClick={() => {
              if (swiped.current) {
                swiped.current = false;
                return;
              }
              if (ready) spot.toggle(person.id);
            }}
            className="absolute inset-0 cursor-pointer bg-transparent p-0 focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-velora-cream/70 disabled:cursor-default"
          >
            <AnimatePresence initial={false} custom={dir}>
              <motion.span
                key={person.id}
                custom={dir}
                initial={{ opacity: 0, x: dir * slide }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -dir * slide }}
                transition={{ duration: reduce ? 0.15 : 0.45, ease: EASE }}
                className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center"
              >
                <span className="block font-sans text-[clamp(15px,4.3vw,19px)] font-bold uppercase leading-[1.25] tracking-[0.06em] text-velora-cream text-balance">
                  {person.name}
                </span>
                <span className="mt-1.5 block font-sans text-[clamp(10px,2.8vw,12px)] font-medium uppercase leading-none tracking-[0.2em] text-white/65">
                  {person.role}
                </span>
              </motion.span>
            </AnimatePresence>
          </button>
        </div>

        <button
          type="button"
          aria-label="Next person"
          disabled={!ready}
          onClick={() => step(1)}
          className={ARROW}
        >
          <Chevron dir="next" />
        </button>
      </div>

      <div className="mt-[clamp(12px,2.2vh,20px)] flex justify-center">
        <div className="flex items-center rounded-full bg-white/[0.06] px-2">
          {PEOPLE.map((p, i) => (
            <button
              key={p.id}
              type="button"
              aria-label={`Show ${p.name}`}
              aria-current={i === index ? "true" : undefined}
              disabled={!ready}
              onClick={() => i !== index && show(i, i > index ? 1 : -1)}
              className="group flex h-7 w-6 cursor-pointer items-center justify-center rounded-full focus-visible:outline focus-visible:outline-1 focus-visible:outline-velora-cream/70 disabled:cursor-default"
            >
              <span
                className={`block h-[5px] w-[5px] rounded-full transition-[background-color,transform] duration-300 ${
                  i === index
                    ? "scale-125 bg-velora-cream"
                    : "bg-white/30 group-hover:bg-white/55"
                }`}
              />
            </button>
          ))}
        </div>
      </div>
    </motion.div>
  );
}
