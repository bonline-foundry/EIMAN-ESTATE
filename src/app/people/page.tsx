"use client";

import Image from "next/image";
import { motion, useReducedMotion } from "framer-motion";
import type { CSSProperties } from "react";
import { BackToHomeLink } from "@/components/BackToHome";

/*
 * People page: one cinematic "stage" built around a single studio group portrait.
 * On every screen the whole composition (title, intro, group, names) fits in one frame.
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

const PHOTO = "/people-stage.webp";
const PHOTO_ALT =
  "The Eiman Estates leadership team, five men in dark suits photographed together on a dark studio stage.";
const EASE = [0.16, 1, 0.3, 1] as const;

// Where the group sits inside the photo (fractions of the 3710 x 2254 image), measured
// from heads (y 896) to the end of the floor reflection (y 1800), x 1347 to 2370.
const GROUP = { w: 0.276, h: 0.401, cx: 0.499, cy: 0.598 };
const PHOTO_ASPECT = 3710 / 2254;

type Align = "left" | "center" | "right";
type Plate = { name: string; role: string; align: Align };

// Plates align toward the group's center axis: outer plates point inward,
// the middle plate is centered. The text edges form a symmetric shape under the photo.
const ROW_ONE: Plate[] = [
  { name: "Md. Tareq Al Mamun", role: "Chairman", align: "right" },
  { name: "Dr. M. Shamim Z. Bosunia", role: "Technical Advisor", align: "center" },
  { name: "Rokibul Hasan Chowdhury", role: "Business Advisor", align: "left" },
];
const ROW_TWO: Plate[] = [
  { name: "Abu Rasel Muhammad Masum", role: "Managing Director", align: "right" },
  { name: "Md. Asadur Rahman", role: "Legal Advisor", align: "left" },
];

const INTRO =
  "Eiman Estates Ltd. is formed and governed by an eclectic mix of industry dignitaries. Their collective years of experience and profound sense of judgement are always there to guide you through this journey of investment partnership.";

const ALIGN_CLASS: Record<Align, string> = {
  left: "justify-self-start text-left",
  center: "justify-self-center text-center",
  right: "justify-self-end text-right",
};

const HAIRLINE_BG = "bg-[linear-gradient(90deg,transparent,rgba(255,255,255,0.22),transparent)]";

function NamePlate({
  plate,
  className = "",
  nameStyle,
  roleStyle,
  nameClass = "",
  roleClass = "",
}: {
  plate: Plate;
  className?: string;
  nameStyle?: CSSProperties;
  roleStyle?: CSSProperties;
  nameClass?: string;
  roleClass?: string;
}) {
  return (
    <li className={className}>
      <p className={`font-sans font-bold uppercase leading-[1.4] tracking-[0.08em] text-white ${nameClass}`} style={nameStyle}>
        {plate.name}
      </p>
      <p
        className={`mt-[0.15em] font-sans font-normal uppercase leading-[1.4] tracking-[0.12em] text-white/85 ${roleClass}`}
        style={roleStyle}
      >
        {plate.role}
      </p>
    </li>
  );
}

/* Fading 1px rule that frames the name block (not part of the photo). */
function Hairline({
  width,
  delay,
  reduce,
  className = "",
}: {
  width: string;
  delay: number;
  reduce: boolean | null;
  className?: string;
}) {
  return (
    <motion.div
      aria-hidden
      initial={reduce ? false : { scaleX: 0, opacity: 0 }}
      animate={{ scaleX: 1, opacity: 1 }}
      transition={{ duration: 1.4, delay, ease: EASE }}
      className={`mx-auto h-px shrink-0 ${HAIRLINE_BG} ${className}`}
      style={{ width }}
    />
  );
}

const fadeIn = (reduce: boolean | null, delay: number, y = 16) => ({
  initial: reduce ? false : { opacity: 0, y },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 1.1, delay, ease: EASE },
});

function WideStage({ reduce }: { reduce: boolean | null }) {
  const nameSize = { fontSize: "max(11px, 0.647cqw)" };
  const roleSize = { fontSize: "max(10px, 0.593cqw)" };

  return (
    <section
      aria-labelledby="people-title"
      className="relative hidden overflow-hidden bg-people-stage wide-stage:block"
      // Exactly one viewport tall: the whole composition fits on screen without scrolling.
      // Wider screens get black margins (the photo edges already fade to black), narrower ones crop the sides.
      style={{ height: "max(100dvh, 560px)" }}
    >
      <div
        className="absolute left-1/2 top-0 h-full -translate-x-1/2 [container-type:inline-size]"
        style={{ aspectRatio: "3710 / 2254" }}
      >
        <motion.div
          className="absolute inset-0"
          initial={reduce ? false : { opacity: 0, scale: 1.04 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 1.8, ease: EASE }}
        >
          {/* fetchPriority boosts the visible (LCP) image; the hidden layout's lazy image never loads. */}
          <Image src={PHOTO} alt={PHOTO_ALT} fill fetchPriority="high" sizes="(min-aspect-ratio: 5/4) 165vh, 100vw" className="object-cover" />
          {/* Soften the photo's left/right edges into the stage colour when margins show. */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-[linear-gradient(90deg,var(--people-stage)_0%,transparent_6%,transparent_94%,var(--people-stage)_100%)]"
          />
        </motion.div>

        {/* Title + intro. Title line box top at y 205 of 1127 (cap top 218.5). */}
        <div className="relative z-10 flex flex-col items-center px-6 text-center" style={{ paddingTop: "11.05cqw" }}>
          <motion.h1
            id="people-title"
            {...fadeIn(reduce, 0.3)}
            className="font-serif font-light leading-[1.1] text-white"
            style={{ fontSize: "max(40px, 3.45cqw)" }}
          >
            People
          </motion.h1>
          <motion.p
            {...fadeIn(reduce, 0.45)}
            className="font-serif font-light leading-[1.444] text-white"
            style={{ fontSize: "max(15px, 0.97cqw)", maxWidth: "46em", marginTop: "1.27cqw" }}
          >
            {INTRO}
          </motion.p>
        </div>

        {/* Name block. First hairline at y 922.5 of 1127, on the floor line under the group. */}
        <div className="absolute inset-x-0 z-10" style={{ top: "49.73cqw" }}>
          <Hairline width="34.4cqw" delay={0.9} reduce={reduce} />

          <motion.ul
            {...fadeIn(reduce, 1.05, 10)}
            className="mx-auto grid w-max grid-cols-[1fr_auto_1fr] items-start"
            style={{ columnGap: "4.85cqw", paddingTop: "1.19cqw" }}
          >
            {ROW_ONE.map((p) => (
              <NamePlate key={p.name} plate={p} className={ALIGN_CLASS[p.align]} nameStyle={nameSize} roleStyle={roleSize} />
            ))}
          </motion.ul>

          {/* Two equal columns keep the gap between the two plates on the center axis. */}
          <motion.ul
            {...fadeIn(reduce, 1.2, 10)}
            className="grid grid-cols-2 items-start"
            style={{ columnGap: "4.53cqw", marginTop: "1.37cqw" }}
          >
            {ROW_TWO.map((p) => (
              <NamePlate key={p.name} plate={p} className={ALIGN_CLASS[p.align]} nameStyle={nameSize} roleStyle={roleSize} />
            ))}
          </motion.ul>

          <div style={{ marginTop: "1.16cqw" }}>
            <Hairline width="22.1cqw" delay={1.1} reduce={reduce} />
          </div>
        </div>
      </div>
    </section>
  );
}

// Compact order for two columns: pairs mirror around the center axis, the 5th plate is centered.
const FRAME_PLATES: Plate[] = [
  { ...ROW_ONE[0], align: "right" },
  { ...ROW_ONE[2], align: "left" },
  { ...ROW_TWO[0], align: "right" },
  { ...ROW_TWO[1], align: "left" },
  { ...ROW_ONE[1], align: "center" },
];

function FrameStage({ reduce }: { reduce: boolean | null }) {
  // Image width that makes the whole group fit the frame: limited by frame width
  // (group at 90% of it) or by frame height (group at 88% of it, leaving headroom above
  // the heads), whichever is smaller.
  const imgWidth = `min(${(90 / GROUP.w).toFixed(1)}cqw, ${((88 * PHOTO_ASPECT) / GROUP.h).toFixed(1)}cqh)`;

  return (
    <section
      aria-labelledby="people-title-frame"
      // Below md the floating Brochure pill (fixed, bottom 24/32px, 48px tall) owns the
      // bottom strip, so the frame reserves it and the last name never sits under the pill.
      className="relative flex h-[100dvh] min-h-[540px] flex-col overflow-hidden bg-people-stage pb-[88px] pt-[106px] wide-stage:hidden sm:pb-[96px] md:pb-[max(20px,env(safe-area-inset-bottom))] lg:pt-[136px]"
    >
      {/* Title row shares the height of the Back link row, so it sits beside it. */}
      <div className="relative z-10 flex shrink-0 flex-col items-center px-6 text-center">
        <motion.h1
          id="people-title-frame"
          {...fadeIn(reduce, 0.2)}
          className="font-serif text-[clamp(30px,7.5vw,44px)] font-light leading-[1.1] text-white [@media(max-height:620px)]:text-[28px]"
        >
          People
        </motion.h1>
        <motion.p
          {...fadeIn(reduce, 0.35)}
          className="mt-[clamp(8px,1.4vh,16px)] max-w-[34em] font-serif text-[clamp(13px,3.4vw,16px)] font-light leading-[1.5] text-white [@media(max-height:620px)]:text-[13px] [@media(max-height:620px)]:leading-[1.4]"
        >
          {INTRO}
        </motion.p>
      </div>

      {/* This slot takes the remaining height; the group is scaled to fit it and centered.
          The photo is not clipped to the slot: it continues behind the title and the names
          (as on wide screens), so there is no visible photo edge and no fade over the image.
          The section's overflow-hidden is the only clip. */}
      <motion.div
        className="relative mt-[clamp(8px,2vh,28px)] min-h-[96px] w-full flex-1 [container-type:size]"
        initial={reduce ? false : { opacity: 0, scale: 1.04 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 1.6, delay: 0.1, ease: EASE }}
      >
        <div
          className="absolute left-1/2 top-1/2"
          style={{
            width: imgWidth,
            aspectRatio: "3710 / 2254",
            transform: `translate(-${GROUP.cx * 100}%, -${GROUP.cy * 100}%)`,
          }}
        >
          <Image src={PHOTO} alt={PHOTO_ALT} fill fetchPriority="high" sizes="(max-width: 900px) 340vw, 200vw" className="object-cover" />
          {/* Fade only the photo's own outer edges (empty floor and backdrop, never the people),
              so no seam shows where the photo ends on narrow phones. */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-[linear-gradient(0deg,var(--people-stage)_0%,transparent_12%),linear-gradient(90deg,var(--people-stage)_0%,transparent_4%,transparent_96%,var(--people-stage)_100%)]"
          />
        </div>
      </motion.div>

      {/* Name block: two mirrored columns, like the wide layout's rows.
          Screens under 620px tall (small phones) drop the hairlines and tighten type. */}
      <div className="relative z-10 mx-auto w-full max-w-[640px] shrink-0 px-6">
        <Hairline width="70%" delay={0.7} reduce={reduce} className="[@media(max-height:620px)]:hidden" />
        <motion.ul
          {...fadeIn(reduce, 0.8, 10)}
          className="mt-[clamp(10px,1.8vh,22px)] grid grid-cols-2 gap-x-[clamp(16px,6vw,56px)] gap-y-[clamp(8px,1.4vh,16px)] [@media(max-height:620px)]:gap-y-1"
        >
          {FRAME_PLATES.map((p, i) => (
            <NamePlate
              key={p.name}
              plate={p}
              className={i === FRAME_PLATES.length - 1 ? "col-span-2 justify-self-center text-center" : ALIGN_CLASS[p.align]}
              nameClass="text-[clamp(10px,2.7vw,13px)]"
              roleClass="text-[clamp(9px,2.4vw,11px)]"
            />
          ))}
        </motion.ul>
        <Hairline width="45%" delay={0.9} reduce={reduce} className="mt-[clamp(10px,1.8vh,22px)] [@media(max-height:620px)]:hidden" />
      </div>
    </section>
  );
}

export default function PeoplePage() {
  const reduce = useReducedMotion();
  return (
    <main className="relative bg-people-stage">
      {/* Same spot as the shared link on other inner pages (header gutter, 36px under the header),
          overlaid instead of in flow so the stage starts at the top of the page. */}
      <BackToHomeLink className="absolute left-6 top-[106px] z-20 !text-white focus-visible:!outline-white lg:left-10 lg:top-[136px]" />
      <WideStage reduce={reduce} />
      <FrameStage reduce={reduce} />
    </main>
  );
}
