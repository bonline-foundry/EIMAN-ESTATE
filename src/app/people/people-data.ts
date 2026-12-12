/*
 * One record per leader. The same record drives the photo layer, the spotlight and the
 * name plate, so the face, the light and the name can never drift apart.
 *
 * Geometry is in fractions of the 3710 x 2254 studio photo. The layers in /public were cut
 * from that photo (people-<id>.webp) and sit on a clean plate with the people removed
 * (people-plate.webp). Re-layered, they reproduce the original photo.
 *
 * Identity mapping (left to right in the photo), confirmed by the client:
 * A Tareq, B Masum, C Shamim (seated), D Rokibul, E Asadur.
 */

export type PersonId = "tareq" | "masum" | "shamim" | "rokibul" | "asadur";

export type Box = { left: number; top: number; width: number; height: number };

export type Person = {
  id: PersonId;
  name: string;
  role: string;
  src: string;
  /** Layer bounds inside the photo (fractions). */
  box: Box;
  /** Order in the entrance sequence (0 = first). */
  order: number;
};

export const PHOTO_ASPECT = 3710 / 2254;
export const PLATE = "/people-plate.webp";
export const HITMAP = "/people-hitmap.png";

export const PEOPLE: Person[] = [
  {
    id: "tareq",
    name: "Md. Tareq Al Mamun",
    role: "Chairman",
    src: "/people-tareq.webp",
    box: { left: 0.36146, top: 0.41925, width: 0.07925, height: 0.36025 },
    order: 3,
  },
  {
    id: "masum",
    name: "Abu Rasel Muhammad Masum",
    role: "Managing Director",
    src: "/people-masum.webp",
    box: { left: 0.42938, top: 0.42635, width: 0.07116, height: 0.35182 },
    order: 1,
  },
  {
    id: "shamim",
    name: "Dr. M. Shamim Z. Bosunia",
    role: "Technical Advisor",
    src: "/people-shamim.webp",
    box: { left: 0.43019, top: 0.51375, width: 0.11617, height: 0.26575 },
    order: 0,
  },
  {
    id: "rokibul",
    name: "Rokibul Hasan Chowdhury",
    role: "Business Advisor",
    src: "/people-rokibul.webp",
    box: { left: 0.49677, top: 0.39441, width: 0.08059, height: 0.37888 },
    order: 2,
  },
  {
    id: "asadur",
    name: "Md. Asadur Rahman",
    role: "Legal Advisor",
    src: "/people-asadur.webp",
    box: { left: 0.57358, top: 0.40949, width: 0.06712, height: 0.35537 },
    order: 4,
  },
];

export const PERSON = Object.fromEntries(PEOPLE.map((p) => [p.id, p])) as Record<PersonId, Person>;

/* Entrance timeline, seconds from the moment the stage enters the viewport. */
export const TIMELINE = {
  /** A warm glow rises on the floor under the seated leader's chair. */
  glowAt: 0.3,
  glowFor: 1.0,
  /** Then his two sides and the chair are drawn in fine line. */
  strokeAt: 1.0,
  strokeFor: 1.4,
  /** Then he fills in inside the drawing while the lines fade away. */
  leadAt: 2.2,
  leadFor: 1.5,
  /** Standing leaders, one after another. */
  standingAt: 3.3,
  standingGap: 0.35,
  standingFor: 1.2,
  /** The room lights up once the last standing leader has started to appear. */
  roomAt: 4.5,
  /** Names, then title and intro. */
  namesAt: 5.2,
  namesGap: 0.1,
  titleAt: 5.7,
  /** Hover and tap respond from here (everyone is lit). */
  interactiveAt: 5.7,
} as const;

export function revealStart(p: Person) {
  return p.order === 0 ? TIMELINE.leadAt : TIMELINE.standingAt + (p.order - 1) * TIMELINE.standingGap;
}

export function revealDuration(p: Person) {
  return p.order === 0 ? TIMELINE.leadFor : TIMELINE.standingFor;
}
