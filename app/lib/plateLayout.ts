/**
 * Plate geometry shared by the <PlateBadge> component and the /api/plate image
 * route, so the page reserves exactly the size of the baked PNG.
 *
 * Pure data + math only (no React, no fs) - safe to import anywhere.
 */
import { AL_CAP_HEIGHT, AL_WIDTHS } from "./albaniaFontMetrics";
import { germanStateOf, DISTRICT_SEALS } from "./germanySeals";
import { BELGIUM_CATEGORIES, parseBelgiumPlateType } from "./belgiumData";
import { parseBosniaPlateType } from "./bosniaData";
import { parseBulgariaPlateType } from "./bulgariaData";
import { parseCroatiaPlateType } from "./croatiaData";
import { AT_CAP_HEIGHT, AT_WIDTHS } from "./austriaFontMetrics";
import { AT47_CAP_HEIGHT, AT47_WIDTHS } from "./austria1947FontMetrics";
import { BA_CAP_HEIGHT, BA_WIDTHS } from "./bosniaFontMetrics";
import { BG_CAP_HEIGHT, BG_WIDTHS } from "./bulgariaFontMetrics";
import { DD_CAP_HEIGHT, DD_ADVANCE } from "./ddinMetrics";
import { CZF_CAP_HEIGHT, CZF_WIDTHS } from "./czechFontMetrics";

/**
 * Lettering per country. "fe" = FE-Schrift (default everywhere);
 * "al" = Albanian plate glyphs traced from assets/fonts/albania-glyphs.png
 * (scripts/build-albania-font.cjs). Only used on plates with real artwork.
 */
export type PlateFont = "fe" | "al" | "at" | "at47" | "ba" | "bg" | "dd" | "cz";
const COUNTRY_FONT: Record<string, PlateFont> = { albania: "al", austria: "at" };
export function plateFont(country: string): PlateFont {
  return COUNTRY_FONT[country.toLowerCase()] ?? "fe";
}

/** Albanian glyph spacing, in glyph-sheet pixels. */
export const AL_SIDE_BEARING = 12;
export const AL_SPACE = 70;
/** Austrian glyph spacing (assets/fonts/austria-glyphs.png), in glyph-sheet pixels. */
export const AT_SIDE_BEARING = 12;
export const AT_SPACE = 80;
/** Czech plate lettering (traced from assets/fonts/czech-glyphs.png), in 4× pixels. */
export const CZ_SIDE_BEARING = 30;
export const CZ_SPACE = 200;
/** Bulgarian plate lettering (built from real plates by scripts/build-bulgaria-font.cjs), in 4× pixels. */
export const BG_SIDE_BEARING = 28;
export const BG_SPACE = 250;
/** Bosnian plate lettering (assets/fonts/bosnia-glyphs.png), in glyph-sheet pixels. */
export const BA_SIDE_BEARING = 6;
export const BA_SPACE = 36;
/** 1947-system lettering (assets/fonts/austria-1947-glyphs.png). */
export const AT47_SIDE_BEARING = 14;
export const AT47_SPACE = 60;
/** Glyph keys of a run: the state prefix "St" is a single ligature glyph. */
export function glyphKeys47(s: string): string[] {
  const m = s.match(/^ST(?=[ \d])/);
  return m ? ["St", ...s.slice(2)] : [...s];
}

/**
 * One line of writing on the plate (artwork pixels): its writable area and how
 * many text pieces it holds. With `seal`, the line is laid out as
 * "<piece 1> ● <piece 2>" (seal: true) or "● <piece 1>" (seal: "left") - the seal is
 * drawn by the renderer, not baked into the artwork, so every plate comes out
 * centred with equal margins.
 */
export type ArtRow = {
  y0: number; y1: number; x0: number; x1: number; slots: number;
  /** Letter spacing of this row only (default: the plate's tracking). */
  tracking?: number;
  seal?: boolean | "left" | "right";
  /** Gap beside the seal as a fraction of the row height (default SEAL_GAP) - smaller on narrow rows. */
  gap?: number;
  /** Place the text against the right edge of the row instead of centring it. */
  align?: "right" | "left";
  /** Start this row at the left edge of another row's lettering (index into rows) but never further right than this row's x0, e.g. Albanian US plates: AB over the first digit, at the far left. */
  alignWith?: number;
  /** With alignWith: the furthest right (art px) the row may start; it never starts left of x0. */
  alignMax?: number;
  /** Sized on its own (never shrinks the rest of the plate), e.g. the month in the red box. */
  own?: boolean;
  /** Lettering for this row only (e.g. the DIN date lines on the yellow / red strip). */
  font?: PlateFont;
};

/**
 * How plate text is divided over the pieces (all rows, in order):
 *  - "whole":     everything as one piece
 *  - "seal":      first letter group | rest            ("AB 195 IF" → AB | 195 IF)
 *  - "al-double":  letters | digits | final letters     ("AB 123 CD" → AB | 123 | CD)
 *  - "al-us":      letters | digits + final letters      ("AB 450 GI" → AB ● / 450 GI: US-size plate)
 *  - "al-us-line": (empty) | one line                    ("AB 876 LT" → seal alone on top / AB 876LT on the bottom line: US-size, one line)
 *  - "al-twoline": letters | digits+final letters      ("AB 123 FG" → AB | 123FG)
 *  - "al-moto":    letters | digits                    ("AB 123" → AB | 123)
 *  - "al-trailer-two": letters | "R" + digits          ("AB R 456" → AB | R 456)
 */
export type SplitRule = "hr-three" | "bg-moto" | "bg-two" | "bg-year" | "ba-two-eu" | "ba-two" | "be-seal" | "be-two" | "at47-two" | "at-prov" | "at-prov-two" | "at-two" | "at-seal" | "de-two" | "de-two-s" | "de-season" | "de-season-two" | "de-federal" | "de-military" | "de-military-two" | "de-transit" | "de-wechsel" | "whole" | "seal" | "al-double" | "al-us" | "al-us-line" | "al-twoline" | "al-moto" | "al-trailer-two";

export type PlateArt = {
  src: string;          // path under /public
  w: number;            // image width (px)
  h: number;            // image height (px)
  rows: ArtRow[];
  split: SplitRule;
  /** Seal image drawn between the first two pieces of a `seal` row. */
  seal?: string;
  /** Fixed-shape seal image (width ÷ height); its height is rowH × sealH. */
  sealAspect?: number;
  /** Horizontal squeeze of FE-Schrift for this artwork (default CONDENSE). */
  condense?: number;
  /** Make FE-Schrift lighter: erode the outline by this many em (default: the usual extra weight). */
  thin?: number;
  /** Print dashes as middle dots (Croatian diplomatic plates). */
  dots?: boolean;
  /** Upper limit for the spacing fillWidth adds, in em. */
  maxTrack?: number;
  /** Spread the characters so the text fills the whole width of its row (all rows share the tightest spacing). */
  fillWidth?: boolean;
  /** Extra space after every character, in em (default 0). */
  tracking?: number;
  /** Share of the row height the capitals fill (default 0.72). */
  fill?: number;
  /** Austria: draw the coat of arms of the plate's state (by district) instead of a fixed seal. */
  stateSeals?: boolean;
  /** Height of a state coat of arms as a fraction of its row. */
  sealH?: number;
  /** Lettering for this artwork (default: the country's). */
  font?: PlateFont;
  /** Optional stickers (art pixel box); the plate type's "-stN" suffix chooses which are shown (bit 1, 2 …; default all). */
  stickers?: { src: string; x: number; y: number; w: number; h: number; bit: number }[];
  /** Lettering colour (default near-black). */
  textColor?: string;
  /** Germany (DIN two-row / US): seals at fixed spots (art pixels): the state seal or the inspection sticker. */
  fixed?: { kind: "state" | "hu" | "temp" | "w" | "img"; x: number; y: number; d: number; src?: string; fy?: number }[];
  /** Germany 5-day plates: the blue seal in the gap between the district and the number (art-pixel centre height and diameter). */
  tempSeal?: { y: number; d: number };
  /** Stamped lettering and raised seals: draw a soft shadow under them. */
  emboss?: boolean;
  /** Germany: the seal slot holds an inspection sticker over the state seal (art-pixel centres and diameters). */
  huSeals?: { stickerY: number; sealY: number; stickerD: number; sealD: number; frontY: number; dash?: { y: number; w: number; h: number; src?: string }; topSrc?: string; noSticker?: boolean; dx?: number };
  /** Width of a word space in em (FE-Schrift; default 0.5). */
  space?: number;
};

/** Seal size and the gap either side of it, as fractions of the row height. */
export const SEAL_DIAMETER = 0.194;
export const SEAL_GAP = 0.075;

/**
 * Real plate artwork. Keys are "<country>" (the default for that country) or
 * "<country>:<plateType>" for a specific plate type, e.g. "albania:trailer-2011-single".
 *
 * Artwork must NOT contain the seal (it is placed per plate). Prepare new
 * backgrounds with scripts/plate-art.cjs so borders match, then add an entry
 * with the writable area (x0–x1 already padded away from the bands).
 */
export const PLATE_ART: Record<string, PlateArt> = {
  // cars_current_single.png (1000×221): white area x108–899, y14–205.
  albania: {
    src: "/plates/albania/cars_current_single.png",
    w: 1000,
    h: 221,
    rows: [{ y0: 14, y1: 205, x0: 124, x1: 883, slots: 2, seal: true }],
    split: "seal",
    seal: "/plates/albania/seal.png",
  },
  // cars_us.png again: US-size plate with ONE line of text on the lower half and the seal alone, centred on top.
  // "AB 876 LT" → ● / AB 876LT
  "albania:car-2011-us-line": {
    src: "/plates/albania/cars_us.png",
    w: 940,
    h: 474,
    rows: [
      { y0: 23, y1: 241, x0: 192, x1: 747, slots: 1, seal: "right" },
      { y0: 242, y1: 450, x0: 60, x1: 880, slots: 1 },
    ],
    split: "al-us-line",
    seal: "/plates/albania/seal.png",
  },
  // trailer_single.png (1602×358, border 14 / radius 27): teal area x179–1422, y23–334. White lettering.
  "albania:trailer-2011-single": {
    src: "/plates/albania/trailer_single.png",
    w: 1602,
    h: 358,
    rows: [{ y0: 23, y1: 334, x0: 205, x1: 1396, slots: 2, seal: true }],
    split: "seal",
    seal: "/plates/albania/seal.png",
    textColor: "#fff",
  },
  // cars_us.png (940×474): US-size plate. Top row between the bands x178–761, y23–241;
  // bottom row full width y242–450.  "AB 450 GI" → AB ● / 450 GI (as on real plates)
  "albania:car-2011-us": {
    src: "/plates/albania/cars_us.png",
    w: 940,
    h: 474,
    rows: [
      { y0: 23, y1: 241, x0: 192, x1: 747, slots: 1, seal: "right", alignWith: 1, alignMax: 211 },
      { y0: 242, y1: 450, x0: 60, x1: 880, slots: 1 },
    ],
    split: "al-us",
    seal: "/plates/albania/seal.png",
  },
  // cars_double.png (488×394): the two-line plate. Top row between the bands x108–387, y14–197,
  // seal to the LEFT of the letters; bottom row full width y198–379.  "AB 123 FG" → ● AB / 123FG
  "albania:car-2011-double": {
    src: "/plates/albania/cars_double.png",
    w: 488,
    h: 394,
    rows: [
      { y0: 14, y1: 197, x0: 120, x1: 376, slots: 1, seal: "left" },
      { y0: 198, y1: 379, x0: 36, x1: 452, slots: 1 },
    ],
    split: "al-twoline",
    seal: "/plates/albania/seal.png",
  },
  // trailer_double.png (486×392, border 8): teal like the single-line trailer; top row between the bands x107–386, y13–196,
  // seal left of the letters; bottom row y197–378.  "AB R 456" → ● AB / R 456. White lettering.
  "albania:trailer-2011-double": {
    src: "/plates/albania/trailer_double.png",
    w: 486,
    h: 392,
    rows: [
      { y0: 13, y1: 196, x0: 119, x1: 375, slots: 1, seal: "left" },
      { y0: 197, y1: 378, x0: 35, x1: 451, slots: 1 },
    ],
    split: "al-trailer-two",
    seal: "/plates/albania/seal.png",
    textColor: "#fff",
  },
  // moto.png (408×394, border 8): new square motorcycle plate. Top row between the bands
  // x108–308, y14–197, seal left of the letters (tight - the row is narrow); bottom row y198–379.
  // "AB 123" → ● AB / 123
  "albania:moto-2011": {
    src: "/plates/albania/moto.png",
    w: 408,
    h: 394,
    rows: [
      { y0: 14, y1: 197, x0: 112, x1: 306, slots: 1, seal: "left", gap: 0.04 },
      { y0: 198, y1: 379, x0: 34, x1: 374, slots: 1 },
    ],
    split: "al-moto",
    seal: "/plates/albania/seal.png",
  },
  // cars_old.png (1602×358): pre-2011 plate, red band; white area x179–1570, y23–334. No seal.
  "albania:car-1993-single": {
    src: "/plates/albania/cars_old.png",
    w: 1602,
    h: 358,
    rows: [{ y0: 23, y1: 334, x0: 205, x1: 1545, slots: 1 }],
    split: "whole",
  },
  // ── Czech: standard plate with the two inspection stickers (toggleable). FE-Schrift for now. ──
  "czech:single-euro": { src: "/plates/czech/single-euro.png", w: 1000, h: 221, rows: [{ y0: 26, y1: 196, x0: 114, x1: 446, slots: 1, align: "left" }, { y0: 26, y1: 196, x0: 574, x1: 975, slots: 1, align: "left" }], split: "at-two", font: "cz", fill: 0.9, stickers: [{ src: "/plates/czech/sticker-red.png", x: 452, y: 26, w: 86, h: 86, bit: 1 }, { src: "/plates/czech/sticker-green.png", x: 452, y: 112, w: 86, h: 86, bit: 2 }] },
  "czech:single": { src: "/plates/czech/single.png", w: 1000, h: 221, rows: [{ y0: 26, y1: 196, x0: 40, x1: 446, slots: 1, align: "left" }, { y0: 26, y1: 196, x0: 574, x1: 975, slots: 1, align: "left" }], split: "at-two", font: "cz", fill: 0.9, stickers: [{ src: "/plates/czech/sticker-red.png", x: 452, y: 26, w: 86, h: 86, bit: 1 }, { src: "/plates/czech/sticker-green.png", x: 452, y: 112, w: 86, h: 86, bit: 2 }] },
  // motorcycle: small plate, region (digit + letter) above, four digits below, one inspection sticker
  "czech:moto-euro": { src: "/plates/czech/moto-euro.png", w: 328, h: 260, rows: [{ y0: 20, y1: 124, x0: 84, x1: 216, slots: 1, align: "left" }, { y0: 140, y1: 240, x0: 30, x1: 308, slots: 1, align: "left" }], split: "at-two", font: "cz", fill: 0.92, stickers: [{ src: "/plates/czech/sticker-red.png", x: 220, y: 30, w: 82, h: 82, bit: 1 }] },
  "czech:moto": { src: "/plates/czech/moto.png", w: 328, h: 260, rows: [{ y0: 20, y1: 124, x0: 30, x1: 216, slots: 1, align: "left" }, { y0: 140, y1: 240, x0: 30, x1: 308, slots: 1, align: "left" }], split: "at-two", font: "cz", fill: 0.92, stickers: [{ src: "/plates/czech/sticker-red.png", x: 220, y: 30, w: 82, h: 82, bit: 1 }] },
  // US-size plate: region above, number below, stickers in a column at the right
  "czech:us-euro": { src: "/plates/czech/us-euro.png", w: 1000, h: 497, rows: [{ y0: 44, y1: 232, x0: 170, x1: 780, slots: 1 }, { y0: 262, y1: 456, x0: 140, x1: 780, slots: 1 }], split: "at-two", font: "cz", fill: 0.9, stickers: [{ src: "/plates/czech/sticker-red.png", x: 790, y: 44, w: 104, h: 104, bit: 1 }, { src: "/plates/czech/sticker-green.png", x: 790, y: 186, w: 104, h: 104, bit: 2 }] },
  "czech:us": { src: "/plates/czech/us.png", w: 1000, h: 497, rows: [{ y0: 44, y1: 232, x0: 60, x1: 780, slots: 1 }, { y0: 262, y1: 456, x0: 60, x1: 780, slots: 1 }], split: "at-two", font: "cz", fill: 0.9, stickers: [{ src: "/plates/czech/sticker-red.png", x: 790, y: 44, w: 104, h: 104, bit: 1 }, { src: "/plates/czech/sticker-green.png", x: 790, y: 186, w: 104, h: 104, bit: 2 }] },
  // old diplomatic plate: turquoise, yellow lettering
  "czech:diplomatic-old": { src: "/plates/czech/diplomatic-old.png", w: 1000, h: 221, rows: [{ y0: 26, y1: 196, x0: 40, x1: 446, slots: 1, align: "left" }, { y0: 26, y1: 196, x0: 574, x1: 975, slots: 1, align: "left" }], split: "at-two", font: "cz", fill: 0.9, textColor: "#f3b300", stickers: [{ src: "/plates/czech/sticker-red.png", x: 452, y: 26, w: 86, h: 86, bit: 1 }, { src: "/plates/czech/sticker-green.png", x: 452, y: 112, w: 86, h: 86, bit: 2 }] },
  // export plate: red month grid at the right end
  "czech:export": { src: "/plates/czech/export.png", w: 1000, h: 221, rows: [{ y0: 26, y1: 196, x0: 40, x1: 446, slots: 1, align: "left" }, { y0: 26, y1: 196, x0: 574, x1: 880, slots: 1, align: "left" }], split: "at-two", font: "cz", fill: 0.9 },
  // antique vehicles: green, no stickers
  "czech:oldtimer-euro": { src: "/plates/czech/oldtimer-euro.png", w: 1000, h: 221, rows: [{ y0: 26, y1: 196, x0: 114, x1: 446, slots: 1, align: "left" }, { y0: 26, y1: 196, x0: 574, x1: 975, slots: 1, align: "left" }], split: "at-two", font: "cz", fill: 0.9, textColor: "#1e6e30" },
  "czech:oldtimer": { src: "/plates/czech/oldtimer.png", w: 1000, h: 221, rows: [{ y0: 26, y1: 196, x0: 40, x1: 446, slots: 1, align: "left" }, { y0: 26, y1: 196, x0: 574, x1: 975, slots: 1, align: "left" }], split: "at-two", font: "cz", fill: 0.9, textColor: "#1e6e30" },
  // foreign citizens: sky blue with yellow lettering, or dark blue with orange lettering; no euroband, no stickers
  "czech:foreign-turq": { src: "/plates/czech/foreign-turq.png", w: 1000, h: 221, rows: [{ y0: 26, y1: 196, x0: 40, x1: 446, slots: 1, align: "left" }, { y0: 26, y1: 196, x0: 574, x1: 975, slots: 1, align: "left" }], split: "at-two", font: "cz", fill: 0.9, textColor: "#f5c400" },
  "czech:foreign-blue": { src: "/plates/czech/foreign-blue.png", w: 1000, h: 221, rows: [{ y0: 26, y1: 196, x0: 40, x1: 446, slots: 1, align: "left" }, { y0: 26, y1: 196, x0: 574, x1: 975, slots: 1, align: "left" }], split: "at-two", font: "cz", fill: 0.9, textColor: "#e49b2d" },
  // dealer and testing plates: the normal plate, green lettering, no stickers
  "czech:dealer-euro": { src: "/plates/czech/single-euro.png", w: 1000, h: 221, rows: [{ y0: 26, y1: 196, x0: 114, x1: 446, slots: 1, align: "left" }, { y0: 26, y1: 196, x0: 574, x1: 975, slots: 1, align: "left" }], split: "at-two", font: "cz", fill: 0.9, textColor: "#1e6e30" },
  "czech:dealer": { src: "/plates/czech/single.png", w: 1000, h: 221, rows: [{ y0: 26, y1: 196, x0: 40, x1: 446, slots: 1, align: "left" }, { y0: 26, y1: 196, x0: 574, x1: 975, slots: 1, align: "left" }], split: "at-two", font: "cz", fill: 0.9, textColor: "#1e6e30" },
  "czech:dealer-two-euro": { src: "/plates/czech/two-euro.png", w: 560, h: 400, rows: [{ y0: 28, y1: 190, x0: 112, x1: 420, slots: 1, align: "left" }, { y0: 212, y1: 378, x0: 112, x1: 520, slots: 1, align: "left" }], split: "at-two", font: "cz", fill: 0.92, textColor: "#1e6e30" },
  "czech:dealer-two": { src: "/plates/czech/two.png", w: 560, h: 400, rows: [{ y0: 28, y1: 190, x0: 40, x1: 420, slots: 1, align: "left" }, { y0: 212, y1: 378, x0: 40, x1: 520, slots: 1, align: "left" }], split: "at-two", font: "cz", fill: 0.92, textColor: "#1e6e30" },
  "czech:oldtimer-two-euro": { src: "/plates/czech/oldtimer-two-euro.png", w: 560, h: 400, rows: [{ y0: 28, y1: 190, x0: 112, x1: 420, slots: 1, align: "left" }, { y0: 212, y1: 378, x0: 112, x1: 520, slots: 1, align: "left" }], split: "at-two", font: "cz", fill: 0.92, textColor: "#1e6e30" },
  "czech:oldtimer-two": { src: "/plates/czech/oldtimer-two.png", w: 560, h: 400, rows: [{ y0: 28, y1: 190, x0: 40, x1: 420, slots: 1, align: "left" }, { y0: 212, y1: 378, x0: 40, x1: 520, slots: 1, align: "left" }], split: "at-two", font: "cz", fill: 0.92, textColor: "#1e6e30" },
  "czech:oldtimer-us-euro": { src: "/plates/czech/oldtimer-us-euro.png", w: 1000, h: 497, rows: [{ y0: 44, y1: 232, x0: 170, x1: 780, slots: 1 }, { y0: 262, y1: 456, x0: 140, x1: 780, slots: 1 }], split: "at-two", font: "cz", fill: 0.9, textColor: "#1e6e30" },
  "czech:oldtimer-us": { src: "/plates/czech/oldtimer-us.png", w: 1000, h: 497, rows: [{ y0: 44, y1: 232, x0: 60, x1: 780, slots: 1 }, { y0: 262, y1: 456, x0: 60, x1: 780, slots: 1 }], split: "at-two", font: "cz", fill: 0.9, textColor: "#1e6e30" },
  "czech:vanity-euro": { src: "/plates/czech/vanity-euro.png", w: 1000, h: 221, rows: [{ y0: 26, y1: 196, x0: 132, x1: 430, slots: 1, align: "left" }, { y0: 26, y1: 196, x0: 590, x1: 955, slots: 1, align: "left" }], split: "at-two", font: "cz", fill: 0.97, stickers: [{ src: "/plates/czech/sticker-red.png", x: 452, y: 26, w: 86, h: 86, bit: 1 }, { src: "/plates/czech/sticker-green.png", x: 452, y: 112, w: 86, h: 86, bit: 2 }] },
  "czech:vanity": { src: "/plates/czech/vanity.png", w: 1000, h: 221, rows: [{ y0: 26, y1: 196, x0: 60, x1: 430, slots: 1, align: "left" }, { y0: 26, y1: 196, x0: 590, x1: 955, slots: 1, align: "left" }], split: "at-two", font: "cz", fill: 0.97, stickers: [{ src: "/plates/czech/sticker-red.png", x: 452, y: 26, w: 86, h: 86, bit: 1 }, { src: "/plates/czech/sticker-green.png", x: 452, y: 112, w: 86, h: 86, bit: 2 }] },
  "czech:two-euro": { src: "/plates/czech/two-euro.png", w: 560, h: 400, rows: [{ y0: 28, y1: 190, x0: 112, x1: 420, slots: 1, align: "left" }, { y0: 212, y1: 378, x0: 112, x1: 520, slots: 1, align: "left" }], split: "at-two", font: "cz", fill: 0.92, stickers: [{ src: "/plates/czech/sticker-red.png", x: 436, y: 22, w: 82, h: 82, bit: 1 }, { src: "/plates/czech/sticker-green.png", x: 436, y: 108, w: 82, h: 82, bit: 2 }] },
  "czech:two": { src: "/plates/czech/two.png", w: 560, h: 400, rows: [{ y0: 28, y1: 190, x0: 40, x1: 420, slots: 1, align: "left" }, { y0: 212, y1: 378, x0: 40, x1: 520, slots: 1, align: "left" }], split: "at-two", font: "cz", fill: 0.92, stickers: [{ src: "/plates/czech/sticker-red.png", x: 436, y: 22, w: 82, h: 82, bit: 1 }, { src: "/plates/czech/sticker-green.png", x: 436, y: 108, w: 82, h: 82, bit: 2 }] },
  // ── Germany: the full 520 mm plate (FE-Schrift); the stacked inspection sticker + seal sits between the district and the letters/digits ──
  "germany:single": { src: "/plates/germany/single.png", w: 1920, h: 390, rows: [{ y0: 69, y1: 326, x0: 215, x1: 1862, slots: 2, seal: true, gap: 0.26 }], split: "at-seal", seal: "/plates/germany/seals/XX.png", sealAspect: 162 / 322, sealH: 1.16, fill: 0.98, space: 0.2, emboss: true, condense: 0.88, tracking: 0.015, huSeals: { stickerY: 108, sealY: 278, stickerD: 126, sealD: 152, frontY: 245 } },
  // ── Germany, historical DIN plates (before 1994): no euroband, dash between district and letters, DIN lettering ──
  "germany:din": { src: "/plates/germany/din.png", w: 1920, h: 390, rows: [{ y0: 50, y1: 340, x0: 60, x1: 1860, slots: 2, seal: true, gap: 0.06 }], split: "at-seal", font: "dd", fill: 0.92, condense: 0.92, tracking: 0.02, emboss: true, seal: "/plates/germany/seals/XX.png", sealAspect: 1, sealH: 0.51, huSeals: { stickerY: 110, sealY: 294, stickerD: 124, sealD: 148, frontY: 294, dash: { y: 195, w: 112, h: 22 } } },
  "germany:din-two": { src: "/plates/germany/din-two.png", w: 960, h: 600, rows: [{ y0: 40, y1: 290, x0: 280, x1: 680, slots: 1 }, { y0: 310, y1: 565, x0: 50, x1: 910, slots: 1 }], split: "de-two", font: "dd", fill: 0.92, condense: 0.92, tracking: 0.02, emboss: true, fixed: [{ kind: "state", x: 140, y: 165, d: 130 }, { kind: "hu", x: 820, y: 165, d: 130 }] },
  "germany:din-us": { src: "/plates/germany/din-us.png", w: 1000, h: 500, rows: [{ y0: 40, y1: 235, x0: 300, x1: 700, slots: 1 }, { y0: 255, y1: 465, x0: 50, x1: 950, slots: 1 }], split: "de-two", font: "dd", fill: 0.92, condense: 0.92, tracking: 0.02, emboss: true, fixed: [{ kind: "hu", x: 140, y: 140, d: 110 }, { kind: "state", x: 860, y: 140, d: 110 }] },
  // ── Germany, transferable plates (Wechselkennzeichen): a small "W" instead of the sticker, the inspection sticker and the number on the small plate ──
  "germany:transferable": { src: "/plates/germany/transferable.png", w: 1920, h: 390, rows: [{ y0: 69, y1: 326, x0: 215, x1: 1500, slots: 2, seal: true, gap: 0.26 }, { y0: 200, y1: 345, x0: 1605, x1: 1905, slots: 1, own: true }], split: "de-wechsel", fill: 0.98, condense: 0.88, tracking: 0.015, space: 0.2, emboss: true, seal: "/plates/germany/seals/XX.png", sealAspect: 162 / 322, sealH: 1.16, huSeals: { stickerY: 105, sealY: 285, stickerD: 60, sealD: 158, frontY: 285, topSrc: "/plates/germany/w.png" }, fixed: [{ kind: "hu", x: 1755, y: 112, d: 130 }] },
  // two-row / US / motorcycle transferable plates (small plate at the right; a small "W" instead of the sticker on the main plate)
  "germany:transferable-two": { src: "/plates/germany/transferable-two.png", w: 920, h: 500, rows: [{ y0: 36, y1: 252, x0: 150, x1: 520, slots: 1 }, { y0: 300, y1: 478, x0: 40, x1: 660, slots: 1 }, { y0: 300, y1: 478, x0: 735, x1: 905, slots: 1, own: true }], split: "de-wechsel", fill: 0.86, condense: 0.9, tracking: 0.015, emboss: true, fixed: [{ kind: "w", x: 590, y: 96, d: 56 }, { kind: "state", x: 590, y: 240, d: 128 }, { kind: "hu", x: 820, y: 130, d: 120 }] },
  "germany:transferable-us": { src: "/plates/germany/transferable-us.png", w: 1220, h: 590, rows: [{ y0: 56, y1: 277, x0: 300, x1: 640, slots: 1 }, { y0: 313, y1: 540, x0: 80, x1: 930, slots: 1 }, { y0: 313, y1: 540, x0: 1040, x1: 1200, slots: 1, own: true }], split: "de-wechsel", fill: 0.98, condense: 0.9, tracking: 0.015, emboss: true, fixed: [{ kind: "w", x: 815, y: 100, d: 60 }, { kind: "state", x: 815, y: 224, d: 134 }, { kind: "hu", x: 1120, y: 150, d: 130 }] },
  "germany:transferable-moto": { src: "/plates/germany/transferable-moto.png", w: 1160, h: 1000, rows: [{ y0: 60, y1: 340, x0: 230, x1: 860, slots: 1 }, { y0: 690, y1: 970, x0: 50, x1: 850, slots: 1 }, { y0: 690, y1: 970, x0: 940, x1: 1140, slots: 1, own: true }], split: "de-wechsel", fill: 0.86, condense: 0.9, tracking: 0.015, emboss: true, fixed: [{ kind: "state", x: 420, y: 500, d: 180 }, { kind: "w", x: 600, y: 500, d: 90 }, { kind: "hu", x: 1040, y: 330, d: 170 }] },
  // ── Germany, regular two-row, US-size and motorcycle plates: euroband top-left, inspection sticker and state seal at fixed spots ──
  "germany:us": { src: "/plates/germany/us.png", w: 1000, h: 590, rows: [{ y0: 50, y1: 285, x0: 175, x1: 650, slots: 1 }, { y0: 310, y1: 545, x0: 45, x1: 955, slots: 1 }], split: "de-two-s", fill: 0.98, condense: 0.9, tracking: 0.015, emboss: true, fixed: [{ kind: "hu", x: 725, y: 150, d: 112 }, { kind: "state", x: 850, y: 150, d: 112 }] },
  "germany:two": { src: "/plates/germany/two.png", w: 700, h: 500, rows: [{ y0: 36, y1: 252, x0: 130, x1: 410, slots: 1 }, { y0: 300, y1: 478, x0: 40, x1: 660, slots: 1 }], split: "de-two-s", fill: 0.86, condense: 0.9, tracking: 0.015, emboss: true, fixed: [{ kind: "hu", x: 475, y: 100, d: 118 }, { kind: "state", x: 475, y: 228, d: 128, fy: 190 }] },
  "germany:moto": { src: "/plates/germany/moto.png", w: 900, h: 1000, rows: [{ y0: 45, y1: 395, x0: 235, x1: 860, slots: 1 }, { y0: 625, y1: 965, x0: 50, x1: 850, slots: 1 }], split: "de-two-s", fill: 0.98, condense: 0.9, tracking: 0.015, emboss: true, fixed: [{ kind: "hu", x: 345, y: 515, d: 150 }, { kind: "state", x: 535, y: 510, d: 190 }] },
  "germany:moto-old": { src: "/plates/germany/moto-old.png", w: 1100, h: 1000, rows: [{ y0: 100, y1: 470, x0: 275, x1: 990, slots: 1 }, { y0: 530, y1: 930, x0: 280, x1: 990, slots: 1 }], split: "de-two-s", fill: 0.98, condense: 0.9, tracking: 0.015, emboss: true, fixed: [{ kind: "hu", x: 165, y: 560, d: 150 }, { kind: "state", x: 165, y: 770, d: 190 }] },
  // ── Germany, 5-day plates (Kurzzeitkennzeichen): DIN lettering, yellow strip with the expiry date (three small lines), blue seal ──
  "germany:transit": { src: "/plates/germany/transit.png", w: 1920, h: 390, rows: [{ y0: 50, y1: 340, x0: 60, x1: 1660, slots: 2, seal: true, gap: 0.07 }, { y0: 40, y1: 130, x0: 1715, x1: 1895, slots: 1, own: true, font: "dd" }, { y0: 150, y1: 240, x0: 1715, x1: 1895, slots: 1, own: true, font: "dd" }, { y0: 260, y1: 350, x0: 1715, x1: 1895, slots: 1, own: true, font: "dd" }], split: "de-transit", fill: 0.92, condense: 0.88, tracking: 0.015, seal: "/plates/germany/seals/XX.png", sealAspect: 1, sealH: 0.36, tempSeal: { y: 262, d: 104 } },
  "germany:transit-two": { src: "/plates/germany/transit-two.png", w: 960, h: 600, rows: [{ y0: 40, y1: 290, x0: 200, x1: 730, slots: 1 }, { y0: 310, y1: 565, x0: 50, x1: 910, slots: 1 }, { y0: 30, y1: 100, x0: 785, x1: 945, slots: 1, own: true, font: "dd" }, { y0: 118, y1: 188, x0: 785, x1: 945, slots: 1, own: true, font: "dd" }, { y0: 206, y1: 276, x0: 785, x1: 945, slots: 1, own: true, font: "dd" }], split: "de-transit", fill: 0.92, condense: 0.88, tracking: 0.015, fixed: [{ kind: "temp", x: 120, y: 165, d: 110 }] },
  "germany:transit-us": { src: "/plates/germany/transit-us.png", w: 1000, h: 500, rows: [{ y0: 40, y1: 235, x0: 180, x1: 770, slots: 1 }, { y0: 255, y1: 465, x0: 50, x1: 950, slots: 1 }, { y0: 24, y1: 78, x0: 850, x1: 980, slots: 1, own: true, font: "dd" }, { y0: 90, y1: 144, x0: 850, x1: 980, slots: 1, own: true, font: "dd" }, { y0: 156, y1: 210, x0: 850, x1: 980, slots: 1, own: true, font: "dd" }], split: "de-transit", fill: 0.92, condense: 0.88, tracking: 0.015, fixed: [{ kind: "temp", x: 110, y: 140, d: 100 }] },
  // ── Croatia: the supplied plate photo with the lettering removed; the coat of arms is part of the artwork (region on its left, digits on its right). D-DIN lettering. ──
  // two-row car plate: region on top (left of the coat of arms), number below
  "croatia:two-line-euroband": { src: "/plates/croatia/two-euroband.png", w: 1024, h: 700, rows: [{ y0: 76, y1: 326, x0: 220, x1: 790, slots: 1 }, { y0: 346, y1: 626, x0: 50, x1: 974, slots: 1 }], split: "at-two", font: "dd", fill: 0.92, condense: 0.9, tracking: 0.03, thin: -0.02 },
  "croatia:two-line": { src: "/plates/croatia/two.png", w: 1024, h: 700, rows: [{ y0: 76, y1: 326, x0: 40, x1: 790, slots: 1 }, { y0: 346, y1: 626, x0: 50, x1: 974, slots: 1 }], split: "at-two", font: "dd", fill: 0.92, condense: 0.9, tracking: 0.03, thin: -0.02 },
  // motorcycle: square plate, three rows (region / digits / letters), coat of arms top right
  "croatia:triple-row-euroband": { src: "/plates/croatia/moto-euroband.png", w: 1024, h: 1044, rows: [{ y0: 86, y1: 366, x0: 255, x1: 675, slots: 1 }, { y0: 382, y1: 662, x0: 150, x1: 880, slots: 1 }, { y0: 681, y1: 961, x0: 330, x1: 700, slots: 1 }], split: "hr-three", font: "dd", fill: 0.93, condense: 0.9, tracking: 0.03, thin: -0.02 },
  "croatia:triple-row": { src: "/plates/croatia/moto.png", w: 1024, h: 1044, rows: [{ y0: 86, y1: 366, x0: 200, x1: 690, slots: 1 }, { y0: 382, y1: 662, x0: 120, x1: 904, slots: 1 }, { y0: 681, y1: 961, x0: 300, x1: 724, slots: 1 }], split: "hr-three", font: "dd", fill: 0.93, condense: 0.9, tracking: 0.03, thin: -0.02 },
  // police: white, no euroband, blue lettering, coat of arms in the middle (digits either side)
  "croatia:police": { src: "/plates/croatia/police-single.png", w: 1659, h: 393, rows: [{ y0: 74, y1: 321, x0: 90, x1: 730, slots: 1, align: "right" }, { y0: 74, y1: 321, x0: 930, x1: 1570, slots: 1, align: "left" }], split: "seal", font: "dd", fill: 0.9, condense: 0.9, tracking: 0.03, thin: -0.02, textColor: "#1a2d70" },
  // diplomatic: light blue, gold lettering, middle dots, no euroband
  "croatia:diplomatic": { src: "/plates/croatia/diplomatic-single.png", w: 1659, h: 393, rows: [{ y0: 62, y1: 332, x0: 120, x1: 1540, slots: 1 }], split: "whole", font: "dd", fill: 0.82, condense: 0.9, tracking: 0.06, thin: -0.02, textColor: "#f3b02a", dots: true },
  // military (yellow, black lettering) and export (green, yellow lettering): never with a euroband
  "croatia:military": { src: "/plates/croatia/military-single.png", w: 1659, h: 393, rows: [{ y0: 74, y1: 321, x0: 90, x1: 524, slots: 1 }, { y0: 74, y1: 321, x0: 714, x1: 1600, slots: 1, align: "left" }], split: "seal", font: "dd", fill: 0.9, condense: 0.9, tracking: 0.03, thin: -0.02 },
  "croatia:export": { src: "/plates/croatia/export-single.png", w: 1659, h: 393, rows: [{ y0: 74, y1: 321, x0: 90, x1: 524, slots: 1 }, { y0: 74, y1: 321, x0: 714, x1: 1600, slots: 1, align: "left" }], split: "seal", font: "dd", fill: 0.9, condense: 0.9, tracking: 0.03, thin: -0.02, textColor: "#f5d928" },
  // no euroband: the same plate, region centred on the left of the coat of arms
  "croatia:single-line": { src: "/plates/croatia/standard-single-noband.png", w: 1659, h: 393, rows: [{ y0: 74, y1: 321, x0: 192, x1: 548, slots: 1, tracking: 0.08, align: "left" }, { y0: 74, y1: 321, x0: 705, x1: 1600, slots: 1, tracking: 0.12, align: "left" }], split: "seal", font: "dd", fill: 0.95, condense: 0.84, tracking: 0.08, thin: -0.018, dots: true },
  "croatia:single-line-euroband": { src: "/plates/croatia/standard-single.png", w: 1659, h: 393, rows: [{ y0: 74, y1: 321, x0: 226, x1: 548, slots: 1, tracking: 0.08, align: "left" }, { y0: 74, y1: 321, x0: 705, x1: 1600, slots: 1, tracking: 0.12, align: "left" }], split: "seal", font: "dd", fill: 0.95, condense: 0.84, tracking: 0.08, thin: -0.018, dots: true },
  // ── Bulgaria: standard plate (euroband, black frame). FE-Schrift for now - the real lettering has its own shapes. ──
  // two rows: letters (region + final letters) above, digits below, both right of the small euroband
  "bulgaria:two-line-euroband": { src: "/plates/bulgaria/standard-two.png", w: 1024, h: 660, rows: [{ y0: 42, y1: 300, x0: 196, x1: 1000, slots: 1 }, { y0: 347, y1: 605, x0: 196, x1: 1000, slots: 1 }], font: "bg", split: "bg-two", fill: 0.92 },
  "bulgaria:two-line-flag": { src: "/plates/bulgaria/flag-two.png", w: 1024, h: 660, rows: [{ y0: 42, y1: 300, x0: 196, x1: 1000, slots: 1 }, { y0: 347, y1: 605, x0: 196, x1: 1000, slots: 1 }], font: "bg", split: "bg-two", fill: 0.92 },
  // motorcycle: small square plate, region + two letters above, four digits below (the digits run under the band)
  "bulgaria:moto-euroband": { src: "/plates/bulgaria/moto-euroband.png", w: 1024, h: 740, rows: [{ y0: 52, y1: 332, x0: 214, x1: 996, slots: 1 }, { y0: 410, y1: 690, x0: 60, x1: 996, slots: 1 }], font: "bg", split: "bg-moto", fill: 0.92 },
  "bulgaria:moto-flag": { src: "/plates/bulgaria/moto-flag.png", w: 1024, h: 740, rows: [{ y0: 52, y1: 332, x0: 214, x1: 996, slots: 1 }, { y0: 410, y1: 690, x0: 60, x1: 996, slots: 1 }], font: "bg", split: "bg-moto", fill: 0.92 },
  // diplomatic: red plate, white lettering, year at the right end under a dash
  "bulgaria:diplomatic": { src: "/plates/bulgaria/diplomatic-single.png", w: 1000, h: 224, rows: [{ y0: 22, y1: 204, x0: 124, x1: 826, slots: 1 }, { y0: 122, y1: 200, x0: 850, x1: 968, slots: 1, own: true }], font: "bg", split: "bg-year", fill: 0.82, textColor: "#f6f6f6" },
  // foreign citizens: blue plate, white lettering, expiry year under the dash
  "bulgaria:foreign": { src: "/plates/bulgaria/foreign-single.png", w: 1000, h: 224, rows: [{ y0: 22, y1: 204, x0: 124, x1: 826, slots: 1 }, { y0: 122, y1: 200, x0: 850, x1: 968, slots: 1, own: true }], font: "bg", split: "bg-year", fill: 0.82, textColor: "#f6f6f6" },
  "bulgaria:single-flag": { src: "/plates/bulgaria/military-single.png", w: 1000, h: 224, rows: [{ y0: 22, y1: 204, x0: 124, x1: 964, slots: 1 }], font: "bg", split: "whole", fill: 0.82 },
  "bulgaria:temporary": { src: "/plates/bulgaria/temporary-single.png", w: 1000, h: 224, rows: [{ y0: 22, y1: 204, x0: 124, x1: 826, slots: 1 }, { y0: 122, y1: 200, x0: 850, x1: 968, slots: 1, own: true }], font: "bg", split: "bg-year", fill: 0.82 },
  "bulgaria:single-euroband": { src: "/plates/bulgaria/standard-single.png", w: 1000, h: 224, rows: [{ y0: 22, y1: 204, x0: 124, x1: 964, slots: 1 }], font: "bg", split: "whole", fill: 0.82 },
  // ── Bosnia: current plates (euroband, BiH). Same artwork for every category; FE-Schrift lettering. ──
  "bosnia:single-euroband": { src: "/plates/bosnia/standard-single.png", w: 1920, h: 458, rows: [{ y0: 66, y1: 384, x0: 252, x1: 1806, slots: 1 }], split: "whole", fill: 0.86, fillWidth: true, maxTrack: 0.12 },
  // diplomatic: blue plate, no euroband, gold lettering, centred
  "bosnia:diplomatic-single": { src: "/plates/bosnia/diplomatic-single.png", w: 1920, h: 458, rows: [{ y0: 66, y1: 384, x0: 130, x1: 1790, slots: 1 }], split: "whole", fill: 0.86, fillWidth: true, maxTrack: 0.12, textColor: "#f39a2f" },
  "bosnia:diplomatic-two": { src: "/plates/bosnia/diplomatic-two.png", w: 1024, h: 578, rows: [{ y0: 36, y1: 286, x0: 70, x1: 954, slots: 1 }, { y0: 293, y1: 543, x0: 70, x1: 954, slots: 1 }], split: "ba-two", fill: 0.84, fillWidth: true, maxTrack: 0.07, textColor: "#f39a2f" },
  "bosnia:two-line-euroband": { src: "/plates/bosnia/standard-two.png", w: 1024, h: 578, rows: [{ y0: 36, y1: 286, x0: 190, x1: 984, slots: 1 }, { y0: 293, y1: 543, x0: 56, x1: 968, slots: 1 }], split: "ba-two-eu", fill: 0.84, fillWidth: true, maxTrack: 0.07 },
  // ── Bosnia: standard no-euroband plates (white, black frame). Black lettering in the Bosnian font. ──
  "bosnia:single-no-euroband": { src: "/plates/bosnia/y1998-single.png", w: 1024, h: 196, rows: [{ y0: 10, y1: 186, x0: 72, x1: 952, slots: 1 }], split: "whole", font: "ba", fill: 0.88, fillWidth: true },
  "bosnia:two-line-no-euroband": { src: "/plates/bosnia/y1998-two.png", w: 1024, h: 620, rows: [{ y0: 40, y1: 318, x0: 80, x1: 944, slots: 1, align: "left" }, { y0: 302, y1: 580, x0: 80, x1: 944, slots: 1, align: "left" }], split: "ba-two", font: "ba", fill: 0.8, fillWidth: true, maxTrack: 0.08 },
  // ── Belgium: red plates. Euroband at the left; single row has the emblem / dash / DIV stamp as one seal between the first character and the rest ──
  "belgium:single-dash": { src: "/plates/belgium/regular-single.png", w: 1266, h: 261, rows: [{ y0: 31, y1: 229, x0: 143, x1: 1245, slots: 2, seal: true, gap: 0.08 }], split: "be-seal", seal: "/plates/belgium/seal.png", sealAspect: 60 / 184, sealH: 0.93, font: "dd", textColor: "#a3252b", tracking: 0.05, fill: 0.9, condense: 0.92, thin: -0.04 },
  "belgium:single-no-dash": { src: "/plates/belgium/regular-single.png", w: 1266, h: 261, rows: [{ y0: 31, y1: 229, x0: 143, x1: 1245, slots: 1 }], split: "whole", font: "dd", textColor: "#a3252b", tracking: 0.05, fill: 0.9, condense: 0.92, thin: -0.04 },
  "belgium:two-line": { src: "/plates/belgium/regular-two.png", w: 1000, h: 714, rows: [{ y0: 55, y1: 352, x0: 80, x1: 930, slots: 2, seal: true, gap: 0.06 }, { y0: 398, y1: 688, x0: 190, x1: 930, slots: 1, align: "right" }], split: "be-two", seal: "/plates/belgium/seal.png", sealAspect: 60 / 184, sealH: 0.93, textColor: "#a3252b", tracking: 0.05, fill: 0.84, condense: 0.8 },
  "belgium:two-line-us": { src: "/plates/belgium/regular-two.png", w: 1000, h: 714, rows: [{ y0: 55, y1: 352, x0: 80, x1: 930, slots: 2, seal: true, gap: 0.06 }, { y0: 398, y1: 688, x0: 190, x1: 930, slots: 1, align: "right" }], split: "be-two", seal: "/plates/belgium/seal.png", sealAspect: 60 / 184, sealH: 0.93, textColor: "#a3252b", tracking: 0.05, fill: 0.84, condense: 0.8 },
  "belgium:agricultural": { src: "/plates/belgium/agricultural-single.png", w: 1266, h: 261, rows: [{ y0: 31, y1: 229, x0: 143, x1: 1245, slots: 1 }], split: "whole", textColor: "#f4f4f4", tracking: 0.12, fill: 0.7 },
  // ── Belgium: military plates (digits only) - flag strip at x218–278, lettering to its right ──
  "belgium:military-single": { src: "/plates/belgium/military-single.png", w: 1040, h: 241, rows: [{ y0: 30, y1: 210, x0: 300, x1: 950, slots: 1 }], split: "whole" },
  // ── Austria: backgrounds in public/plates/austria; one row per line of lettering ──
  "austria:regular-single": { src: "/plates/austria/regular-single.png", w: 1040, h: 220, rows: [{ y0: 26, y1: 194, x0: 128, x1: 1015, slots: 2, seal: true, gap: 0.08 }], split: "at-seal", stateSeals: true, sealH: 0.56, fill: 0.9, condense: 0.7, tracking: 0.012 },
  "austria:regular-single-noeuro": { src: "/plates/austria/regular-single-noeuro.png", w: 1040, h: 220, rows: [{ y0: 26, y1: 194, x0: 40, x1: 1000, slots: 2, seal: true, gap: 0.08 }], split: "at-seal", stateSeals: true, sealH: 0.56, fill: 0.9, condense: 0.7, tracking: 0.012 },
  "austria:repeater-single": { src: "/plates/austria/repeater-single.png", w: 1040, h: 220, rows: [{ y0: 26, y1: 194, x0: 128, x1: 1005, slots: 2, seal: true, gap: 0.08 }], split: "at-seal", stateSeals: true, sealH: 0.56, fill: 0.9, condense: 0.7, tracking: 0.012, textColor: "#fff" },
  "austria:provisional-single": { src: "/plates/austria/provisional-single.png", w: 1040, h: 220, rows: [{ y0: 26, y1: 194, x0: 60, x1: 880, slots: 2, seal: true, gap: 0.08 }, { y0: 26, y1: 194, x0: 922, x1: 1018, slots: 1, own: true }], split: "at-prov", stateSeals: true, sealH: 0.56, fill: 0.9, condense: 0.7, tracking: 0.012, textColor: "#fff" },
  "austria:provisional-single-small": { src: "/plates/austria/provisional-single-small.png", w: 1040, h: 220, rows: [{ y0: 26, y1: 194, x0: 60, x1: 880, slots: 2, seal: true, gap: 0.08 }, { y0: 26, y1: 194, x0: 922, x1: 1018, slots: 1, own: true }], split: "at-prov", stateSeals: true, sealH: 0.56, fill: 0.9, condense: 0.7, tracking: 0.012, textColor: "#fff" },
  "austria:dealer-single": { src: "/plates/austria/dealer-single.png", w: 1040, h: 240, rows: [{ y0: 30, y1: 208, x0: 60, x1: 985, slots: 2, seal: true, gap: 0.08 }], split: "at-seal", stateSeals: true, sealH: 0.56, fill: 0.9, condense: 0.7, tracking: 0.012, textColor: "#fff" },
  "austria:export-single": { src: "/plates/austria/export-single.png", w: 1040, h: 240, rows: [{ y0: 30, y1: 208, x0: 50, x1: 880, slots: 1 }], split: "whole", textColor: "#fff" },
  // diplomatic: the euroband plate, single text run ("WD-56"), no coat of arms
  "austria:diplomatic": { src: "/plates/austria/regular-single.png", w: 1040, h: 220, rows: [{ y0: 26, y1: 194, x0: 128, x1: 1015, slots: 1 }], split: "whole" },
  // 1947 year system: black plates with white lettering (state prefix + 6 digits, "K 146.804")
  "austria:1947-single": { src: "/plates/austria/y1947-single.png", w: 720, h: 280, rows: [{ y0: 42, y1: 238, x0: 44, x1: 676, slots: 1 }], split: "whole", font: "at47", textColor: "#fff" },
  "austria:1947-two": { src: "/plates/austria/y1947-two.png", w: 500, h: 480, rows: [{ y0: 44, y1: 228, x0: 44, x1: 456, slots: 1 }, { y0: 252, y1: 436, x0: 44, x1: 456, slots: 1 }], split: "at47-two", font: "at47", textColor: "#fff" },
  "austria:regular-two": { src: "/plates/austria/regular-two.png", w: 500, h: 400, rows: [{ y0: 24, y1: 195, x0: 120, x1: 480, slots: 1, seal: "right", gap: 0.2 }, { y0: 200, y1: 376, x0: 30, x1: 470, slots: 1 }], split: "at-two", stateSeals: true, sealH: 0.62, fill: 0.92, condense: 0.7, tracking: 0.01 },
  "austria:regular-two-noeuro": { src: "/plates/austria/regular-two-noeuro.png", w: 540, h: 400, rows: [{ y0: 24, y1: 195, x0: 30, x1: 510, slots: 1, seal: "right", gap: 0.2 }, { y0: 200, y1: 376, x0: 30, x1: 510, slots: 1 }], split: "at-two", stateSeals: true, sealH: 0.62, fill: 0.92, condense: 0.7, tracking: 0.01 },
  "austria:provisional-two": { src: "/plates/austria/provisional-two.png", w: 540, h: 400, rows: [{ y0: 28, y1: 195, x0: 40, x1: 500, slots: 1, seal: "right", gap: 0.2 }, { y0: 202, y1: 376, x0: 40, x1: 395, slots: 1 }, { y0: 202, y1: 376, x0: 421, x1: 502, slots: 1, own: true }], split: "at-prov-two", stateSeals: true, sealH: 0.62, fill: 0.92, condense: 0.7, tracking: 0.01, textColor: "#fff" },
  "austria:dealer-two": { src: "/plates/austria/dealer-two.png", w: 540, h: 400, rows: [{ y0: 28, y1: 195, x0: 40, x1: 500, slots: 1, seal: "right", gap: 0.2 }, { y0: 202, y1: 376, x0: 40, x1: 500, slots: 1 }], split: "at-two", stateSeals: true, sealH: 0.62, fill: 0.92, condense: 0.7, tracking: 0.01, textColor: "#fff" },
  "austria:export-two": { src: "/plates/austria/export-two.png", w: 540, h: 400, rows: [{ y0: 22, y1: 195, x0: 40, x1: 500, slots: 1 }, { y0: 200, y1: 376, x0: 40, x1: 365, slots: 1 }], split: "at-two", fill: 0.92, condense: 0.7, tracking: 0.01, textColor: "#fff" },
};

// Germany: export plates = the 5-day plates with a red strip (the number ends in one letter, with a gap before it)
// Germany: red plates (dealer / test plates): red border and lettering, the state seal without an inspection sticker
{
  const red = { textColor: "#b81f26", fill: 0.98, condense: 0.9, tracking: 0.015 };
  PLATE_ART["germany:red"] = { src: "/plates/germany/red.png", w: 1920, h: 390, rows: [{ y0: 60, y1: 332, x0: 205, x1: 1890, slots: 2, seal: true, gap: 0.12 }], split: "at-seal", ...red, condense: 0.96, seal: "/plates/germany/seals/XX.png", sealAspect: 1, sealH: 0.6, huSeals: { noSticker: true, stickerY: 0, sealY: 195, stickerD: 0, sealD: 160, frontY: 195 } };
  const din = PLATE_ART["germany:din"];
  PLATE_ART["germany:red-din"] = { ...din, src: "/plates/germany/red-din.png", textColor: "#b81f26", emboss: false, huSeals: { ...din.huSeals!, noSticker: true, dash: { ...din.huSeals!.dash!, src: "/plates/germany/red-dash.png" } } };
  PLATE_ART["germany:red-din-two"] = { ...PLATE_ART["germany:din-two"], src: "/plates/germany/red-din-two.png", textColor: "#b81f26", emboss: false, fixed: [{ kind: "state", x: 800, y: 165, d: 140 }] };
  PLATE_ART["germany:red-din-us"] = { ...PLATE_ART["germany:din-us"], src: "/plates/germany/red-din-us.png", textColor: "#b81f26", emboss: false, fixed: [{ kind: "state", x: 840, y: 140, d: 120 }] };
  // official plates in two-row DIN: the sticker on the left, the seal on the right
  PLATE_ART["germany:official-din-two"] = { ...PLATE_ART["germany:din-two"], fixed: [{ kind: "hu", x: 140, y: 165, d: 130 }, { kind: "state", x: 820, y: 165, d: 130 }] };
  // Bundeswehr plates: flag instead of the euroband, the federal seal without an inspection sticker, at most six digits
  const mil = { font: "dd" as const, fill: 0.92, condense: 0.92, tracking: 0.02, emboss: true };
  PLATE_ART["germany:military"] = { src: "/plates/germany/military.png", w: 1920, h: 390, rows: [{ y0: 69, y1: 326, x0: 185, x1: 1880, slots: 2, seal: true, gap: 0.2 }], split: "de-military", ...mil, seal: "/plates/germany/seals/XX.png", sealAspect: 1, sealH: 0.14, huSeals: { noSticker: true, stickerY: 0, sealY: 283, stickerD: 0, sealD: 108, frontY: 283, dx: -126 } };
  PLATE_ART["germany:military-two"] = { src: "/plates/germany/military-two.png", w: 700, h: 500, rows: [{ y0: 36, y1: 252, x0: 120, x1: 470, slots: 1 }, { y0: 300, y1: 478, x0: 120, x1: 665, slots: 1 }], split: "de-military-two", ...mil, fixed: [{ kind: "state", x: 575, y: 140, d: 84 }] };
  PLATE_ART["germany:military-us"] = { src: "/plates/germany/military-us.png", w: 1000, h: 590, rows: [{ y0: 56, y1: 277, x0: 150, x1: 650, slots: 1 }, { y0: 313, y1: 540, x0: 140, x1: 940, slots: 1 }], split: "de-military-two", ...mil, fixed: [{ kind: "state", x: 835, y: 150, d: 96 }] };
  PLATE_ART["germany:military-moto"] = { src: "/plates/germany/military-moto.png", w: 900, h: 1000, rows: [{ y0: 70, y1: 320, x0: 170, x1: 600, slots: 1 }, { y0: 670, y1: 940, x0: 140, x1: 845, slots: 1 }], split: "de-military-two", ...mil, fixed: [{ kind: "state", x: 700, y: 200, d: 120 }] };
  // NATO plates (X): the same without the flag
  for (const k of ["", "-two", "-us", "-moto"]) { const b = PLATE_ART[`germany:military${k}`]; PLATE_ART[`germany:military-nato${k}`] = { ...b, src: `/plates/germany/military-nato${k}.png`, rows: b.rows.map((r) => ({ ...r, x0: Math.max(k === "" ? 60 : 40, r.x0 - 110) })) }; }
  PLATE_ART["germany:red-two"] = { src: "/plates/germany/red-two.png", w: 700, h: 500, rows: [{ y0: 36, y1: 252, x0: 130, x1: 500, slots: 1 }, { y0: 300, y1: 478, x0: 40, x1: 660, slots: 1 }], split: "de-two", ...red, fixed: [{ kind: "state", x: 590, y: 150, d: 118 }] };
  PLATE_ART["germany:red-us"] = { src: "/plates/germany/red-us.png", w: 1000, h: 590, rows: [{ y0: 56, y1: 277, x0: 240, x1: 700, slots: 1 }, { y0: 313, y1: 540, x0: 80, x1: 930, slots: 1 }], split: "de-two", ...red, fixed: [{ kind: "state", x: 840, y: 160, d: 130 }] };
  PLATE_ART["germany:red-moto"] = { src: "/plates/germany/red-moto.png", w: 900, h: 1000, rows: [{ y0: 70, y1: 320, x0: 300, x1: 760, slots: 1 }, { y0: 670, y1: 940, x0: 60, x1: 840, slots: 1 }], split: "de-two", ...red, fixed: [{ kind: "state", x: 610, y: 500, d: 200 }] };
}
// Germany: seasonal plates - the regular plate with the season months (small, stacked over a line) at the right end
{
  const b = PLATE_ART["germany:single"];
  PLATE_ART["germany:season"] = { ...b, src: "/plates/germany/season.png", rows: [{ ...b.rows[0], x1: 1715 }, { y0: 56, y1: 124, x0: 1745, x1: 1880, slots: 1, own: true }, { y0: 256, y1: 324, x0: 1745, x1: 1880, slots: 1, own: true }], split: "de-season" };
}
// seasonal plates in the other formats: the months (start over end) go stacked at the right end of the upper row (scripts/build-germany-art.py draws the line)
for (const k of ["moto-old"]) {
  const b = PLATE_ART[`germany:${k}`], low = k === "us", r = b.rows[low ? 1 : 0], h = r.y1 - r.y0, cw = Math.round(h * 0.42), mh = Math.round(h * 0.3), mx = r.x1 - cw;       // US-size: lower row, the others: upper row
  const main = { ...r, x1: mx - Math.round(h * 0.08) };
  PLATE_ART[`germany:${k}-season`] = { ...b, src: `/plates/germany/season-${k}.png`, split: "de-season-two", rows: [low ? b.rows[0] : main, low ? main : b.rows[1], { y0: r.y0, y1: r.y0 + mh, x0: mx, x1: r.x1, slots: 1, own: true }, { y0: r.y1 - mh, y1: r.y1, x0: mx, x1: r.x1, slots: 1, own: true }] };
}
{ // US-size: stickers side by side right of the district, small months at the end of the lower row
  const b = PLATE_ART["germany:us"];
  PLATE_ART["germany:us-season"] = { ...b, src: "/plates/germany/season-us.png", split: "de-season-two", rows: [{ ...b.rows[0], x0: 200, x1: 620 }, { ...b.rows[1], x1: 825 }, { y0: 340, y1: 398, x0: 845, x1: 935, slots: 1, own: true }, { y0: 452, y1: 510, x0: 845, x1: 935, slots: 1, own: true }], fixed: [{ kind: "hu", x: 700, y: 140, d: 120 }, { kind: "state", x: 840, y: 140, d: 120 }] };
}
{ // two-row: district, the two stickers, then the months at the far right (all of the upper row is used)
  const b = PLATE_ART["germany:two"];
  PLATE_ART["germany:two-season"] = { ...b, src: "/plates/germany/season-two.png", split: "de-season-two", rows: [{ ...b.rows[0], x0: 125, x1: 410 }, b.rows[1], { y0: 42, y1: 114, x0: 586, x1: 664, slots: 1, own: true }, { y0: 182, y1: 254, x0: 586, x1: 664, slots: 1, own: true }], fixed: [{ kind: "hu", x: 480, y: 98, d: 104 }, { kind: "state", x: 480, y: 212, d: 104 }] };
}
{ // motorcycle: the months sit right of the stickers, between the two rows
  const b = PLATE_ART["germany:moto"];
  PLATE_ART["germany:moto-season"] = { ...b, src: "/plates/germany/season-moto.png", split: "de-season-two", rows: [b.rows[0], b.rows[1], { y0: 408, y1: 476, x0: 665, x1: 850, slots: 1, own: true }, { y0: 530, y1: 598, x0: 665, x1: 850, slots: 1, own: true }], fixed: [{ kind: "hu", x: 330, y: 515, d: 150 }, { kind: "state", x: 515, y: 510, d: 190 }] };
}
for (const k of ["", "-two", "-us"]) PLATE_ART[`germany:export${k}`] = { ...PLATE_ART[`germany:transit${k}`], src: `/plates/germany/export${k}.png`, space: 0.3 };
// Germany: shortened plates (480 … 340 mm) - the 520 mm plate with a slice cut from the middle of the face (scripts/build-germany-art.py)
for (const mm of [480, 460, 440, 420, 400, 380, 360, 340]) {
  const base = PLATE_ART["germany:single"];
  const cut = Math.round(((520 - mm) * base.w) / 520);
  PLATE_ART[`germany:w${mm}`] = { ...base, src: `/plates/germany/short-${mm}.png`, w: base.w - cut, rows: base.rows.map((r) => ({ ...r, x1: r.x1 - cut })) };
  const se = PLATE_ART["germany:season"];                                          // seasonal plates keep their months at the right end
  PLATE_ART[`germany:season-w${mm}`] = { ...se, src: `/plates/germany/season-short-${mm}.png`, w: se.w - cut, rows: se.rows.map((r) => (r.own ? { ...r, x0: r.x0 - cut, x1: r.x1 - cut } : { ...r, x1: r.x1 - cut })) };
}

/**
 * Austrian plate types are "at-<category>-<format>" (see austriaData.ts); they share a
 * handful of backgrounds. Returns the PLATE_ART key, or null (mopeds → neutral chip).
 */
function austriaArtKey(plateType?: string | null): string | null {
  const m = (plateType ?? "").match(/^at-(.+?)-(single-euroband|double-euroband|single-no-euroband|double-no-euroband|repeater|moped|moped-green)$/);
  if (!m) return "austria:regular-single";
  const [, cat, fmt] = m;
  if (fmt === "moped" || fmt === "moped-green") return cat === "provisional" ? "austria:provisional-single-small" : "austria:regular-two-noeuro";
  if (fmt === "repeater") return "austria:repeater-single";
  if (cat === "diplomatic") return "austria:diplomatic";
  if (cat === "1947" || cat === "dealer-1947") return fmt.startsWith("double") ? "austria:1947-two" : "austria:1947-single";
  const two = fmt.startsWith("double");
  const euro = !fmt.includes("no-euroband");
  if (cat === "export") return two ? "austria:export-two" : "austria:export-single";
  if (cat === "provisional") return two ? "austria:provisional-two" : "austria:provisional-single";
  if (cat === "dealer" || cat === "dealer-1947") return two ? "austria:dealer-two" : "austria:dealer-single";
  if (two) return euro ? "austria:regular-two" : "austria:regular-two-noeuro";
  return euro ? "austria:regular-single" : "austria:regular-single-noeuro";
}

/** Austrian coats of arms (public/plates/austria/seals): the full panel with the state name, as on the plate. */
const AT_SEAL_ASPECT = 103 / 138;
const DISTRICT_STATE: Record<string, string[]> = {
  vorarlberg: ["B", "BZ", "DO", "FK"],
  wien: ["W"],
  niederoesterreich: ["AM", "BL", "BN", "GD", "GF", "HL", "HO", "KG", "KO", "KR", "KS", "LF", "MD", "ME", "MI", "NK", "P", "PL", "SB", "SW", "TU", "WB", "WN", "WT", "WU", "WY", "ZT"],
  burgenland: ["E", "EU", "GS", "JE", "MA", "ND", "OP", "OW"],
  kaernten: ["FE", "HE", "K", "KL", "SP", "SV", "VI", "VK", "VL", "WO"],
  steiermark: ["BA", "BM", "DL", "FB", "FF", "G", "GB", "GU", "HB", "HF", "JU", "KF", "LB", "LE", "LI", "LN", "MT", "MU", "MZ", "RA", "SO", "VO", "WZ"],
  oberoesterreich: ["BR", "EF", "FR", "GM", "GR", "KI", "L", "LL", "PE", "RI", "RO", "SD", "SE", "SR", "UU", "VB", "WE", "WL"],
  salzburg: ["HA", "JO", "S", "SL", "TA", "ZE"],
  tirol: ["I", "IL", "IM", "KB", "KU", "LA", "LZ", "RE", "SZ"],
  bund: ["BD", "BH", "BP", "FV", "JW", "PT"],
  feuerwehr: ["FW"],
};
/** 1947 year system: the prefix is the state itself. */
const STATE_1947: Record<string, string> = {
  B: "burgenland", G: "steiermark", K: "kaernten", L: "oberoesterreich", N: "niederoesterreich", O: "oberoesterreich",
  S: "salzburg", ST: "steiermark", T: "tirol", V: "vorarlberg", W: "wien",
};
const SEAL_OF_DISTRICT = new Map(Object.entries(DISTRICT_STATE).flatMap(([state, codes]) => codes.map((c) => [c, state] as const)));
function austriaSealFor(district: string, plateType?: string | null): string | null {
  const code = district.toUpperCase();
  const state = /^at-(1947|dealer-1947)-/.test(plateType ?? "") ? STATE_1947[code] : SEAL_OF_DISTRICT.get(code);
  return state ? `/plates/austria/seals/${state}.png` : null;
}
const sealAspect = (_src: string) => AT_SEAL_ASPECT;

/** Artwork for a plate: its exact type first, then the country default. */
/** Czech plate types end in "-st0" … "-st3" when the inspection stickers were chosen (1 = red top, 2 = green bottom); none = both. */
export function czechStickerMask(plateType?: string | null) {
  const m = (plateType ?? "").match(/-st([0-3])$/);
  return m ? Number(m[1]) : 3;
}
export function plateArtFor(country: string, plateType?: string | null): PlateArt | null {
  const key = country.toLowerCase();
  if (key === "germany" && plateType) plateType = plateType.replace(/-ns$/, "");               // "-ns" = seals removed
  if (key === "czech") {
    const t = (plateType ?? "").replace(/-st[0-3]$/, "");
    const mo = t.match(/^cz-moto2001-(?:single|two)(-euro)?$/);
    if (mo) return PLATE_ART[`czech:moto${mo[1] ?? ""}`] ?? null;
    const dl = t.match(/^cz-(dealer2001|testing)-(single|two)(-euro)?$/);              // dealer and testing (F...) plates: green, no stickers
    if (dl) return PLATE_ART[`czech:dealer${dl[2] === "two" ? "-two" : ""}${dl[3] ?? ""}`] ?? null;
    const old = t.match(/^cz-oldtimer2001-(single|two|us)(-euro)?$/);                    // antique plates: green with two rings
    if (old) return PLATE_ART[`czech:oldtimer${old[1] === "single" ? "" : "-" + old[1]}${old[2] ?? ""}`] ?? null;
    const us2 = t.match(/^cz-(sport2001|electric)-us(-euro)?$/);              // the US-size plate for these types too
    if (us2) { const u = PLATE_ART[`czech:us${us2[2] ?? ""}`]; return u ? { ...u, ...(us2[1] === "electric" ? {} : { textColor: "#1e6e30" }), ...(us2[1] === "oldtimer2001" ? { stickers: [] } : {}) } : null; }
    const sp = t.match(/^cz-sport2001-(single|two)(-euro)?$/);                          // sportscars: the normal plate with green lettering
    if (sp) { const a = PLATE_ART[`czech:${sp[1]}${sp[2] ?? ""}`]; return a ? { ...a, textColor: "#1e6e30" } : null; }
    const el = t.match(/^cz-electric-(single|two)(-euro)?$/);          // electric cars: the normal plate, EL + digit + number
    if (el) return PLATE_ART[`czech:${el[1]}${el[2] ?? ""}`] ?? null;
    if (t === "cz-vanity-single-euro") return PLATE_ART["czech:vanity-euro"] ?? null;
    if (t === "cz-vanity-single") return PLATE_ART["czech:vanity-euro"] ?? null;          // vanity plates always have the euroband (older spots were saved without the suffix)
    const fo = t.match(/^cz-foreign-(turq|blue)$/);
    if (fo) return PLATE_ART[`czech:foreign-${fo[1]}`] ?? null;
    const us = t.match(/^cz-car2001-us(-euro)?$/);
    if (us) return PLATE_ART[`czech:us${us[1] ?? ""}`] ?? null;
    if (/^cz-(car1992|military)-single$/.test(t)) return PLATE_ART["czech:single"] ?? null;                 // 1992–2001 and military: no euroband
    if (t === "cz-export-single") return PLATE_ART["czech:export"] ?? null;
    if (t === "cz-diplomatic-single") return PLATE_ART["czech:diplomatic-old"] ?? null;
    if (t === "cz-diplomatic-single-euro") { const a = PLATE_ART["czech:single-euro"]; return a ? { ...a, textColor: "#2f55a8" } : null; }
    const m = t.match(/^cz-car2001-(single|two)(-euro)?$/);
    return m ? PLATE_ART[`czech:${m[1]}${m[2] ?? ""}`] ?? null : null;
  }
  if (key === "germany") {
    // single-row plates of the ordinary kinds (E, H, seasonal and exchange plates look the same); the other kinds are not drawn yet
    const ex = (plateType ?? "").match(/^de-export(?:-(single|double|us))?$/);                          // export plates: the 5-day plate with a red strip
    if (ex) return PLATE_ART[ex[1] === "double" ? "germany:export-two" : ex[1] === "us" ? "germany:export-us" : "germany:export"] ?? null;
    const tr = (plateType ?? "").match(/^de-transit-5day(?:-(single|double|us))?$/);                    // 5-day plates
    if (tr) return PLATE_ART[tr[1] === "double" ? "germany:transit-two" : tr[1] === "us" ? "germany:transit-us" : "germany:transit"] ?? null;
    const fed = (plateType ?? "").match(/^de-federal-(?:bd|bp|bw|thw)(?:-(.+))?$/);                // federal agencies: the official plate layouts, split before the serial number
    if (fed) { const fa = plateArtFor(country, `de-official-${fed[1] ?? "single"}`); return fa ? { ...fa, split: "de-federal" } : null; }
    const din = (plateType ?? "").match(/^de-(?:din-(?:din-)?|(?:official|state-authority|diplomatic)-din-)(single|double|us)(-hu(\d\d|0))?$/);              // historical DIN plates
    if (din && /^de-(?:official|state-authority|diplomatic)-din-double/.test(plateType ?? "")) return PLATE_ART["germany:official-din-two"] ?? null;
    if (din) return PLATE_ART[din[1] === "single" ? "germany:din" : din[1] === "double" ? "germany:din-two" : "germany:din-us"] ?? null;
    if (/^de-transferable-single(-hu(\d\d|0))?$/.test(plateType ?? "")) return PLATE_ART["germany:transferable"] ?? null;                  // Wechselkennzeichen
    const trf = (plateType ?? "").match(/^de-transferable-(double|us|moto)(-hu(\d\d|0))?$/);                  // two-row, US-size and motorcycle Wechselkennzeichen
    if (trf) return PLATE_ART[trf[1] === "double" ? "germany:transferable-two" : trf[1] === "us" ? "germany:transferable-us" : "germany:transferable-moto"] ?? null;
    const mil = (plateType ?? "").match(/^de-military(-nato)?(?:-(single|double|us|moto))?$/);                // Bundeswehr (Y) and NATO (X) plates
    if (mil) return PLATE_ART[`germany:military${mil[1] ? "-nato" : ""}${mil[2] === "double" ? "-two" : mil[2] === "us" ? "-us" : mil[2] === "moto" ? "-moto" : ""}`] ?? null;
    const red = (plateType ?? "").match(/^de-red-\d\d(?:-(single|double|us|moto|din-single|din-double|din-us))?$/);                    // red plates
    if (red) return PLATE_ART[`germany:red${{ double: "-two", us: "-us", moto: "-moto", "din-single": "-din", "din-double": "-din-two", "din-us": "-din-us" }[red[1] ?? ""] ?? ""}`] ?? null;
    const reg = (plateType ?? "").match(/^de-(regular|electric|oldtimer|seasonal|seasonal-h|seasonal-electric|transferable|official|state-authority|diplomatic)-(double|us|moto|moto-old)(-hu(\d\d|0))?$/);      // two-row, US-size and motorcycle plates
    if (reg && /^seasonal/.test(reg[1])) return PLATE_ART[`germany:${reg[2] === "double" ? "two" : reg[2]}-season`] ?? null;
    if (reg) return PLATE_ART[reg[2] === "double" ? "germany:two" : reg[2] === "us" ? "germany:us" : reg[2] === "moto" ? "germany:moto" : "germany:moto-old"] ?? null;
    if (/^de-seasonal(-h|-electric)?(-single)?(-short)?(-hu(\d\d|0))?$/.test(plateType ?? "")) return PLATE_ART["germany:season"] ?? null;
    return !plateType || /^de-(regular|electric|oldtimer|seasonal|seasonal-h|seasonal-electric|transferable|official|state-authority|diplomatic)(-single)?(-short)?(-hu(\d\d|0))?$/.test(plateType) ? PLATE_ART["germany:single"] ?? null : null;
  }
  if (key === "austria") {
    const k = austriaArtKey(plateType);
    const art = k ? PLATE_ART[k] ?? null : null;
    // electric vehicles and green-lettered mopeds: same plate, green characters
    const green = /^at-electric/.test(plateType ?? "") || /moped-green$/.test(plateType ?? "");
    return art && green && !art.textColor ? { ...art, textColor: "#0b7a3b" } : art;
  }
  if (key === "croatia") {
    const { category, format } = parseCroatiaPlateType(plateType);
    if (category === "diplomatic") return PLATE_ART["croatia:diplomatic"] ?? null;
    if (category === "military") return PLATE_ART["croatia:military"] ?? null;
    if (category === "export") return PLATE_ART["croatia:export"] ?? null;
    if (category === "police") return PLATE_ART["croatia:police"] ?? null;
    const art = PLATE_ART[`croatia:${format}`] ?? null;
    if (art && category === "foreign") return { ...art, textColor: "#1f7a3d" };            // foreign citizens: green lettering
    if (art && category === "exceptional") return { ...art, textColor: "#c8202f" };       // exceptional vehicles: red lettering
    return art;
  }
  if (key === "bulgaria") {
    const { category, format } = parseBulgariaPlateType(plateType);
    if (category === "temporary") return PLATE_ART["bulgaria:temporary"] ?? null;
    if (category === "diplomatic") return PLATE_ART["bulgaria:diplomatic"] ?? null;
    if (category === "foreign") return PLATE_ART["bulgaria:foreign"] ?? null;
    if (category === "motorcycle") return PLATE_ART[format.includes("flag") ? "bulgaria:moto-flag" : "bulgaria:moto-euroband"] ?? null;
    if (category === "military" && format.startsWith("two")) return PLATE_ART["bulgaria:two-line-flag"] ?? null;
    if (category === "military" || format === "single-flag") return PLATE_ART["bulgaria:single-flag"] ?? null;
    if (format === "two-line") return PLATE_ART["bulgaria:two-line-euroband"] ?? null;     // older spots
    return PLATE_ART[`bulgaria:${format}`] ?? null;
  }
  if (key === "bosnia") {
    const { category, format } = parseBosniaPlateType(plateType);
    if (category === "diplomatic") return PLATE_ART[format.startsWith("two") ? "bosnia:diplomatic-two" : "bosnia:diplomatic-single"] ?? null;
    const art = PLATE_ART[`bosnia:${format}`] ?? null;
    if (!art || !art.src.includes("standard-")) return art;
    // testing (TT) and portable (MT) plates: red frame and lettering; agricultural plates: green
    if (category === "provisional") return { ...art, src: art.src.replace(".png", "-red.png"), textColor: "#d9231c" };
    if (category === "agricultural") return { ...art, src: art.src.replace(".png", "-green.png"), textColor: "#267d32" };
    return art;
  }
  if (key === "belgium") {
    const { category, format } = parseBelgiumPlateType(plateType);
    // oldtimers have no emblem / DIV stamp; agricultural plates are dark red with white lettering
    const key2 = category === "agricultural" ? "agricultural" : category === "oldtimer" && format === "single-dash" ? "single-no-dash" : format;
    const art = PLATE_ART[`belgium:${key2}`] ?? null;
    // dealer, testing and professional plates have green lettering
    const green = category && BELGIUM_CATEGORIES.find((c) => c.id === category)?.color === "green";
    return art && green
      ? { ...art, src: art.src.replace(".png", "-green.png"), seal: art.seal?.replace("seal.png", "seal-green.png"), textColor: "#1d7a3c" }
      : art;
  }
  return (plateType && PLATE_ART[`${key}:${plateType}`]) || PLATE_ART[key] || null;
}

export const PLATE_HEIGHTS = { xs: 20, sm: 28, md: 38, lg: 58, xl: 86 } as const;
export type PlateSize = keyof typeof PLATE_HEIGHTS;

/* ── FE-Schrift metrics (from assets/fonts/FE-FONT.ttf, units per 1000 em) ── */
export const CAP_TOP = -0.734;     // cap top relative to baseline (em)
export const CAP_BOTTOM = 0.163;   // glyph bottom relative to baseline (em)
export const CONDENSE = 0.84;      // real plate lettering is narrower than the font
export const STROKE = 0.022;       // extra weight (em)

const ADVANCE: Record<string, number> = {
  "0": 600, "1": 656, "2": 653, "3": 634, "4": 670, "5": 652, "6": 600, "7": 596, "8": 600, "9": 600,
  " ": 500, "-": 578,
  A: 703, B: 655, C: 673, D: 655, E: 628, F: 630, G: 644, H: 638, I: 493, J: 623, K: 651, L: 673, M: 673,
  N: 684, O: 635, P: 644, Q: 650, R: 596, S: 620, T: 662, U: 628, V: 678, W: 619, X: 658, Y: 627, Z: 669,
};
/** Letters the font lacks, drawn as base letter + dots. */
export const UMLAUT_BASE: Record<string, string> = { "Ä": "A", "Ö": "O", "Ü": "U" };
/** Croatian letters the plate font lacks: base letter + a drawn mark (caron, acute, or the bar of Đ). */
export const ACCENT: Record<string, [string, "caron" | "acute" | "bar"]> = {
  "Č": ["C", "caron"], "Ć": ["C", "acute"], "Š": ["S", "caron"], "Ž": ["Z", "caron"], "Đ": ["D", "bar"],
};

export function charAdvanceEm(ch: string) {
  return (ADVANCE[UMLAUT_BASE[ch] ?? ACCENT[ch]?.[0] ?? ch] ?? 640) / 1000;
}
export function textAdvanceEm(s: string) {
  let w = 0;
  for (const ch of s) w += charAdvanceEm(ch);
  return w;
}

/** Albanian glyphs: sheet px → em, scaled so capitals match FE-Schrift's cap height. */
const AL_PX_TO_EM = (CAP_BOTTOM - CAP_TOP) / AL_CAP_HEIGHT;

const AT_PX_TO_EM = (CAP_BOTTOM - CAP_TOP) / AT_CAP_HEIGHT;

/** Rendered width of a text run in em, for the given lettering (condensing included). */
export function textWidthEm(s: string, font: PlateFont, condense: number = CONDENSE) {
  if (font === "cz") {                                       // traced Czech plate lettering
    let px = 0;
    for (const ch of s) px += ch in CZF_WIDTHS ? CZF_WIDTHS[ch] + 2 * CZ_SIDE_BEARING : CZ_SPACE;
    return px * ((CAP_BOTTOM - CAP_TOP) / CZF_CAP_HEIGHT);
  }
  if (font === "dd") {                                       // D-DIN (Croatian plates)
    let w = 0;
    for (const ch of s) w += DD_ADVANCE[ch] ?? DD_ADVANCE[ACCENT[ch]?.[0] ?? UMLAUT_BASE[ch] ?? ch] ?? 0.55;
    return w * condense;
  }
  if (font === "bg") {
    let px = 0;
    for (const ch of s) px += ch in BG_WIDTHS ? BG_WIDTHS[ch] + 2 * BG_SIDE_BEARING : BG_SPACE;
    return px * ((CAP_BOTTOM - CAP_TOP) / BG_CAP_HEIGHT);
  }
  if (font === "ba") {
    let px = 0;
    for (const ch of s) px += ch in BA_WIDTHS ? BA_WIDTHS[ch] + 2 * BA_SIDE_BEARING : BA_SPACE;
    return px * ((CAP_BOTTOM - CAP_TOP) / BA_CAP_HEIGHT);
  }
  if (font === "at47") {
    let px = 0;
    for (const k of glyphKeys47(s)) px += k in AT47_WIDTHS ? AT47_WIDTHS[k] + 2 * AT47_SIDE_BEARING : AT47_SPACE;
    return px * ((CAP_BOTTOM - CAP_TOP) / AT47_CAP_HEIGHT);
  }
  if (font === "at") {
    let px = 0;
    for (const ch of s) px += ch in AT_WIDTHS ? AT_WIDTHS[ch] + 2 * AT_SIDE_BEARING : AT_SPACE;
    return px * AT_PX_TO_EM * (condense / CONDENSE);       // a plate's condense narrows the letters (default: unchanged)
  }
  if (font === "al") {
    let px = 0;
    for (const ch of s) px += ch in AL_WIDTHS ? AL_WIDTHS[ch] + 2 * AL_SIDE_BEARING : AL_SPACE;
    return px * AL_PX_TO_EM;
  }
  return textAdvanceEm(s) * condense;
}

/** Normalise stored plate text into how it is printed on the plate. */
export function formatPlateText(country: string, raw: string) {
  const t = String(raw || "").toUpperCase().trim().replace(/\s+/g, " ");
  if (country === "germany" && t.includes("-")) {
    // Stored as "M-AB123" → printed "M AB 123"
    const [district, ...rest] = t.split("-");
    const tail = rest.join("-").replace(/^([A-ZÄÖÜ]+)(\d)/, "$1 $2");
    return `${district} ${tail}`;
  }
  return t;
}

/** Divide plate text into pieces, one per slot. Returns null if the text doesn't fit the rule. */
function splitText(rule: SplitRule, text: string): string[] | null {
  if (rule === "be-seal" || rule === "be-two") {                                         // Belgian: 1-ABC-123 → 1 | ABC-123   (two rows: 1-ABC | 123)
    const t = text.trim().toUpperCase();
    const m = t.match(/^(\d)-?([A-Z]{3})-?(\d{3})$/);
    if (m) return rule === "be-seal" ? [m[1], `${m[2]}-${m[3]}`] : [m[1], m[2], m[3]];
    const g = t.match(/^([A-Z0-9])-(.+)$/);                                               // O-ABC-123, T-AAA, Z-AAA …
    if (!g) return null;
    if (rule === "be-seal") return [g[1], g[2]];
    const parts = g[2].match(/^([A-Z]+)-?(\d+)$/);
    return parts ? [g[1], parts[1], parts[2]] : null;
  }
  if (rule === "hr-three") {                                                            // ZG 9619 GU → ZG | 9619 | GU  (motorcycle: region, digits, letters)
    const t = text.trim().split(" ");
    return t.length === 3 ? t : null;
  }
  if (rule === "bg-moto") {                                                             // C 9669 EP → "C EP" | 9669  (motorcycle: three letters, a gap after the region)
    const t = text.trim().split(" ");
    if (t.length !== 3) return null;
    return [`${t[0]} ${t[2]}`, t[1]];
  }
  if (rule === "bg-two") {                                                              // CA 1936 CT → CACT | 1936  (letters above, digits below)
    const t = text.trim().split(" ");
    if (t.length === 2) return [t[0], t[1]];                       // vanity: region above, the custom text below
    if (t.length !== 3) return null;
    return [t[0] + t[2], t[1]];
  }
  if (rule === "bg-year") {                                                             // 201 M 091 19 → 201 M 091 | 19  (year in the red block)
    const t = text.trim().split(" ");
    if (t.length < 2 || !/^[0-9]{2}$/.test(t[t.length - 1])) return null;
    return [t.slice(0, -1).join(" "), t[t.length - 1]];
  }
  if (rule === "ba-two-eu") {                                                           // K98-M-599 → K98 | -M-599
    const m = text.trim().match(/^([^-]+)(-.+)$/);
    return m ? [m[1], m[2]] : null;
  }
  if (rule === "ba-two") {
    const m = text.trim().match(/^([^-]+)-([^-]+)-([^-]+)$/);                              // 743-M-844 → 743-M | -844
    return m ? [`${m[1]}-${m[2]}`, `-${m[3]}`] : null;
  }
  if (rule === "at47-two") {                                                           // "K 146.804" → K 146 | 804
    const m = text.trim().match(/^(\S+)\s+(\d{1,3})\.?(\d{1,3})$/);
    return m ? [`${m[1]} ${m[2]}`, m[3]] : null;
  }
  if (rule === "at-prov" || rule === "at-prov-two") {                                   // "W 12345 A 12" → W 12345 A | 12  (month in the red box)
    const t = text.trim().split(" ");
    if (t.length < 3 || !/^\d{1,2}$/.test(t[t.length - 1])) return null;
    const month = t.pop()!;
    if (rule === "at-prov") return t.length >= 2 ? [t[0], t.slice(1).join(" "), month] : null;
    return t.length >= 2 ? [t[0], t.slice(1).join(" "), month] : null;
  }
  if (rule === "de-wechsel") {                                                         // HER H 22-2 → HER | H 22 | 2 (district, letters + digits, number on the small plate)
    const m = text.trim().match(/^(\S+)\s+(.+?)(?:-(\w+))?$/);
    return m ? [m[1], m[2], m[3] ?? ""] : null;
  }
  if (rule === "de-military") {                                                        // Y 123456 → Y- | 123 456 (letter, digits in two groups of three)
    const m = text.trim().match(/^([A-Z])[\s-]+(\d{1,6})$/);
    return m ? [m[1] + "-", m[2].length > 4 ? `${m[2].slice(0, 3)} ${m[2].slice(3)}` : m[2]] : null;
  }
  if (rule === "de-military-two") {                                                    // Y 123456 → Y-12 | 3456 (the last four digits in the lower row)
    const m = text.trim().match(/^([A-Z])[\s-]+(\d{1,6})$/);
    return m ? [m[1] + "-" + m[2].slice(0, Math.max(0, m[2].length - 4)), m[2].slice(-4)] : null;
  }
  if (rule === "de-federal") {                                                         // BD 5 2345 → BD 5 | 2345 (agency code, serial)
    const m = text.trim().match(/^(.*\S)\s+(\d+)$/);
    return m ? [m[1], m[2]] : null;
  }
  if (rule === "de-season-two") {                                                      // B AB 1234 04/10 → B | AB1234 | 04 | 10 (two-row: no space in the lower row)
    const m = text.trim().match(/^(\S+?)[\s-]+(.+?)(?:\s+(\d\d)\/(\d\d))?$/);
    return m ? [m[1], m[2].replace(/\s+/g, " "), m[3] ?? "", m[4] ?? ""] : null;
  }
  if (rule === "de-season") {                                                          // B AB 1234 04/10 → B | AB 1234 | 04 | 10 (district, rest, first month over last month)
    const m = text.trim().match(/^(\S+)\s+(.+?)(?:\s+(\d\d)\/(\d\d))?$/);
    return m ? [m[1], m[2], m[3] ?? "", m[4] ?? ""] : null;
  }
  if (rule === "de-transit") {                                                         // A 123456 20.04.15 → A | 123456 | 20 | 04 | 15 (district, number, day, month, year of the expiry date)
    const m = text.trim().match(/^(\S+)\s+(\d+(?:\s?[A-Z])?)(?:\s+(\d\d)\.(\d\d)\.(\d\d))?$/);             // export plates: the number ends in one letter (458 C)
    return m ? [m[1], m[2].replace(/(\d)([A-Z])$/, "$1 $2"), m[3] ?? "", m[4] ?? "", m[5] ?? ""] : null;
  }
  if (rule === "de-two-s") {                                                            // M PT 191H → M | PT 191H (regular two-row plates keep the space in the lower row)
    const m = text.trim().match(/^(\S+?)[\s-]+(.+)$/);
    return m ? [m[1], m[2].replace(/\s+/g, " ")] : null;
  }
  if (rule === "de-two") {                                                              // A BC 1234 → A | BC1234 (DIN two-row: no space in the lower row)
    const m = text.trim().match(/^(\S+?)[\s-]+(.+)$/);
    return m ? [m[1], m[2].replace(/\s+/g, "")] : null;
  }
  if (rule === "at-two" || rule === "at-seal") {
    const m = text.trim().match(/^(\S+?)[\s-]+(.+)$/);                                 // "W 12345 A" → W | 12345 A ; "12R-3456" → 12R | 3456
    return m ? [m[1], m[2]] : null;
  }
  if (rule === "seal") {
    const m = text.match(/^([A-ZČĆĐŠŽ]{1,3}|\d{3})\s?(.+)$/);     // "AB 195 IF" → AB | 195 IF
    return m ? [m[1], m[2].trim()] : null;
  }
  if (rule === "al-moto") {
    const m = text.replace(/\s+/g, "").match(/^([A-Z]{1,3})(\d{1,4})$/);                 // AB123 → AB | 123
    return m ? [m[1], m[2]] : null;
  }
  if (rule === "al-trailer-two") {
    const m = text.replace(/\s+/g, " ").trim().match(/^([A-Z]{1,3}) ?R ?(\d{1,4})$/);     // AB R 456 → AB | R 456
    return m ? [m[1], `R ${m[2]}`] : null;
  }
  if (rule === "al-twoline") {
    const m = text.replace(/\s+/g, "").match(/^([A-Z]{1,3})(\d{1,4}[A-Z]{1,3})$/);   // AB123FG → AB | 123FG
    return m ? [m[1], m[2]] : null;
  }
  if (rule === "al-us") {
    const m = text.replace(/\s+/g, "").match(/^([A-Z]{1,3})(\d{1,4})([A-Z]{1,3})$/);   // AB450GI → AB | 450 GI
    return m ? [m[1], `${m[2]} ${m[3]}`] : null;
  }
  if (rule === "al-us-line") {
    const m = text.replace(/\s+/g, "").match(/^([A-Z]{1,3})(\d{1,4})([A-Z]{1,3})$/);   // AB876LT → "" | AB 876LT
    return m ? ["", `${m[1]} ${m[2]}${m[3]}`] : null;
  }
  if (rule === "al-double") {
    const m = text.replace(/\s+/g, "").match(/^([A-Z]{1,3})(\d{1,4})([A-Z]{1,3})$/); // AB123CD
    return m ? [m[1], m[2], m[3]] : null;
  }
  return null;
}

export type TextRun = {
  text: string;
  x0: number;          // horizontal slot the run is placed in
  x1: number;
  align: "left" | "center" | "right";
  fontSize: number;
  centerY: number;     // vertical centre of the capitals
  tracking?: number;   // extra space after each character, em
  capTop?: number;     // capital top relative to the baseline, em (default: FE-Schrift's)
  capBottom?: number;
  font?: PlateFont;    // lettering of this run when it differs from the plate's
  condense?: number;   // FE-Schrift squeeze
  thin?: number;       // FE-Schrift lightening, em
  space?: number;      // width of a word space, em (default: the font's)
};

/** Left edge of a run of the given width inside its slot. */
export function runStartX(run: Pick<TextRun, "x0" | "x1" | "align">, width: number) {
  if (run.align === "left") return run.x0;
  if (run.align === "right") return run.x1 - width;
  return run.x0 + (run.x1 - run.x0 - width) / 2;
}

export type PlateLayout = {
  width: number;
  height: number;
  printed: string;
  art: PlateArt | null;
  /** Lettering used for the runs ("fe" on plain chips). */
  font: PlateFont;
  runs: TextRun[];
  /** Seals to draw (centre + diameter, in output pixels). */
  seals: { cx: number; cy: number; d: number; h?: number; src?: string }[];
  /** Stickers to draw (output pixels). */
  stickers: { src: string; x: number; y: number; w: number; h: number }[];
  /** Neutral chip styling when there is no artwork. */
  chip: { border: number; radius: number } | null;
};

export function plateLayout(country: string, rawText: string, height: number, plateType?: string | null): PlateLayout {
  const key = country.toLowerCase();
  const noSeals = key === "germany" && /-ns$/.test(plateType ?? "");                               // German plates without seals and stickers
  if (noSeals) plateType = plateType!.replace(/-ns$/, "");
  const printed = formatPlateText(key, rawText);
  const h = height;
  let art = plateArtFor(key, plateType);
  const capH = CAP_BOTTOM - CAP_TOP; // em
  // German plates are made as short as the registration allows: 7–8 characters 520 mm, 6 → 460, 5 → 400, 4 → 360, 3 → 340 (only for plates marked "-short")
  const seasonal = art === PLATE_ART["germany:season"];
  if (key === "germany" && (art === PLATE_ART["germany:single"] || seasonal) && /^de-(regular|electric|oldtimer|seasonal|seasonal-h|seasonal-electric)-single-short(-hu(\d\d|0))?$/.test(plateType ?? "")) {
    const n = printed.replace(/\s\d\d\/\d\d$/, "").replace(/[^A-Z0-9ÄÖÜ]/g, "").length + (seasonal && /\s\d\d\/\d\d$/.test(printed) ? 1 : 0);      // the stacked months count as one character
    const mm = n >= 7 ? 520 : n === 6 ? 460 : n === 5 ? 400 : n === 4 ? 360 : 340;
    if (mm < 520) art = PLATE_ART[`germany:${seasonal ? "season-" : ""}w${mm}`] ?? art;
  }

  if (art) {
    const font = art.font ?? plateFont(key);
    const capHF = font === "dd" ? DD_CAP_HEIGHT : capH;
    const stateSrc = art.stateSeals ? austriaSealFor(printed.split(" ")[0], plateType) : null;
    const s = h / art.h;
    const width = Math.round(art.w * s);

    // Pieces per row. Text that doesn't match the plate's pattern goes, whole,
    // into the tallest row (no seal).
    let pieces = splitText(art.split, printed);
    // Austrian plates always leave a gap between letters and digits: FK90 -> FK 90
    if (key === "austria" && pieces && pieces.length === 2 && (art.split === "at-seal" || art.split === "at-two")) pieces = [pieces[0], pieces[1].replace(/([A-Z])(\d)/g, "$1 $2").replace(/(\d)([A-Z])/g, "$1 $2")];
    const totalSlots = art.rows.reduce((n, r) => n + r.slots, 0);
    let rows: { row: ArtRow; texts: string[] }[];
    if (pieces && pieces.length === totalSlots) {
      let i = 0;
      rows = art.rows.map((row) => { const texts = pieces.slice(i, i + row.slots); i += row.slots; return { row, texts }; });
    } else {
      const row = art.rows.reduce((p, q) => (q.y1 - q.y0 > p.y1 - p.y0 ? q : p));
      rows = [{ row, texts: [printed] }];
    }

    const lines = rows.map(({ row, texts }) => {
      const rowFont = row.font ?? font;                           // a row can have its own lettering (DIN dates on the strip)
      const rowCap = rowFont === "dd" ? DD_CAP_HEIGHT : capH;
      const rowH = (row.y1 - row.y0) * s;
      // seal: true → between the first two pieces; seal: "left" → before the first piece
      const hasSeal = (art.seal || stateSrc) && row.seal;
      const mode: "between" | "left" | "right" | null = !hasSeal ? null
        : row.seal === "left" ? (texts.length >= 1 ? "left" : null)
        : row.seal === "right" ? (texts.length >= 1 ? "right" : null)
        : (texts.length === 2 ? "between" : null);
      const sealH = mode && (stateSrc || art.sealAspect) ? rowH * (art.sealH ?? 0.8) : 0;
      const sealD = !mode ? 0 : stateSrc ? sealH * sealAspect(stateSrc) : art.sealAspect ? sealH * art.sealAspect : rowH * SEAL_DIAMETER;
      const gap = mode ? rowH * (row.gap ?? SEAL_GAP) : 0;
      const gaps = mode === "between" ? 2 : mode === "left" || mode === "right" ? 1 : 0;   // gaps touching the seal
      const ems = texts.map((t) => textWidthEm(art.dots ? t.replace(/-/g, "·") : t, rowFont, art.condense ?? (rowFont === "dd" ? 1 : CONDENSE)) + (row.tracking ?? art.tracking ?? 0) * [...t].length + (art.space !== undefined && rowFont === "fe" ? [...t].filter((c) => c === " ").length * (art.space - 0.5) * (art.condense ?? CONDENSE) : 0));
      return { row, texts, rowH, mode, sealD, sealH, gap, gaps, ems, rowFont, rowCap, avail: (row.x1 - row.x0) * s };
    });
    const fit = (l: (typeof lines)[number]) => Math.min((l.rowH * (art.fill ?? 0.72)) / l.rowCap, (l.avail - l.sealD - l.gaps * l.gap) / Math.max(l.ems.reduce((x, y) => x + y, 0), 0.5));

    // One letter height for the whole plate: capped by every row's height and by
    // every row's width (text + seal must fit between the bands).
    const shared = lines.filter((l) => !l.row.own);
    const fontSize = Math.min(...(shared.length ? shared : lines).map(fit));   // capitals fill ~72% of the row

    // fillWidth: stretch the letter spacing until the widest line spans its whole row
    let fillTrack = 0;
    if (art.fillWidth) {
      const ts = lines.filter((l) => !l.mode && l.texts.length === 1 && [...l.texts[0]].length > 1)
        .map((l) => (l.avail - l.ems[0] * fontSize) / (([...l.texts[0]].length - 1) * fontSize));
      if (ts.length) fillTrack = Math.max(0, Math.min(art.maxTrack ?? Infinity, ...ts));
    }

    const runs: TextRun[] = [];
    const seals: { cx: number; cy: number; d: number; h?: number; src?: string }[] = [];
    for (const l of lines) {
      const fs = l.row.own ? Math.min(fontSize, fit(l)) : fontSize;
      const widths = l.ems.map((em, i) => em * fs + (fillTrack ? fillTrack * fs * ([...l.texts[i]].length - 1) : 0));
      const total = widths.reduce((x, y) => x + y, 0) + l.sealD + l.gaps * l.gap;
      const startOf = (o: (typeof lines)[number]) => {
        const w = o.ems.reduce((a, b) => a + b, 0) * fs + o.sealD + o.gaps * o.gap;
        return o.row.align === "right" ? o.row.x1 * s - w : o.row.align === "left" ? o.row.x0 * s : o.row.x0 * s + (o.avail - w) / 2;
      };
      let x = l.row.alignWith !== undefined && lines[l.row.alignWith] ? Math.max(l.row.x0 * s, Math.min(startOf(lines[l.row.alignWith]), (l.row.alignMax ?? l.row.x1) * s)) : l.row.align === "right" ? l.row.x1 * s - total : l.row.align === "left" ? l.row.x0 * s : l.row.x0 * s + (l.avail - total) / 2;               // centred → equal margins
      const centerY = ((l.row.y0 + l.row.y1) / 2) * s;
      if (l.mode === "left") {                                    // ● then the text
        seals.push({ cx: x + l.sealD / 2, cy: centerY, d: l.sealD, h: l.sealH || undefined, src: stateSrc ?? undefined });
        x += l.sealD + l.gap;
      }
      l.texts.forEach((text, i) => {
        // Belgian lettering has no slashed zero: use the plain O
        runs.push({ text: key === "belgium" ? text.replace(/0/g, "O") : art.dots ? text.replace(/-/g, "·") : text, x0: x, x1: x + widths[i], align: "left", fontSize: fs, centerY, tracking: (l.row.tracking ?? art.tracking ?? 0) + fillTrack, condense: art.condense ?? (l.rowFont === "dd" ? 1 : undefined), thin: art.thin, space: art.space, ...(l.rowFont !== font ? { font: l.rowFont } : {}), ...(l.rowFont === "dd" ? { capTop: -DD_CAP_HEIGHT, capBottom: 0 } : {}) });
        x += widths[i];
        if (l.mode === "right" && i === l.texts.length - 1) {                 // text then ●
          seals.push({ cx: x + l.gap + l.sealD / 2, cy: centerY, d: l.sealD, h: l.sealH || undefined, src: stateSrc ?? undefined });
        }
        if (l.mode === "between" && i === 0) {                    // piece ● piece
          seals.push({ cx: x + l.gap + l.sealD / 2, cy: centerY, d: l.sealD, h: l.sealH || undefined, src: stateSrc ?? undefined });
          x += l.sealD + 2 * l.gap;
        }
      });
    }

    const mask = czechStickerMask(plateType);
    const stickers = (art.stickers ?? []).filter((k) => mask & k.bit).map((k) => ({ src: k.src, x: k.x * s, y: k.y * s, w: k.w * s, h: k.h * s }));
    if (art.huSeals || art.fixed || art.tempSeal) {                       // German seals: inspection sticker + state seal ("-hu0" = no sticker, front plates)
      const hu = (plateType ?? "").match(/-hu(\d\d|0)$/);
      const yy = hu ? (hu[1] === "0" ? null : hu[1]) : "25";
      const district = printed.split(" ")[0];
      const st = /^de-diplomatic/.test(plateType ?? "") ? "BE" : germanStateOf(district);                 // diplomatic plates carry the Berlin seal
      const kind = /^de-export/.test(plateType ?? "") ? "-export" : /^de-transit/.test(plateType ?? "") ? "-temp" : "";      // export plates: red seal, short-term plates: blue seal
      const sealSrc = `/plates/germany/seals/${DISTRICT_SEALS.has(district) ? "d-" + district + kind : st ? st + kind : "XX"}.png`;
      const huSrc = `/plates/germany/hu/${yy}.png`;
      const tempKind = /^de-export/.test(plateType ?? "") ? "-export" : "-temp";            // red seal on export plates, blue on 5-day plates
      if (art.huSeals) {
        const b = art.huSeals;
        const slots = seals.splice(0, seals.length);
        for (const e of slots) {
          if (b.topSrc) seals.push({ cx: e.cx, cy: b.stickerY * s, d: b.stickerD * s, h: b.stickerD * s, src: b.topSrc });
          else if (yy && !b.noSticker) seals.push({ cx: e.cx, cy: b.stickerY * s, d: b.stickerD * s, h: b.stickerD * s, src: huSrc });
          if (b.dash) seals.push({ cx: e.cx, cy: b.dash.y * s, d: b.dash.w * s, h: b.dash.h * s, src: b.dash.src ?? "/plates/germany/dash.png" });
          seals.push({ cx: e.cx + (b.dx ?? 0) * s, cy: (yy ? b.sealY : b.frontY) * s, d: b.sealD * s, h: b.sealD * s, src: sealSrc });
        }
      }
      if (art.tempSeal) {                                                                 // 5-day plates: a blue seal in the gap
        const slots = seals.splice(0, seals.length);
        const blue = `/plates/germany/seals/${DISTRICT_SEALS.has(district) ? "d-" + district : st ?? "XX"}${tempKind}.png`;
        for (const e of slots) seals.push({ cx: e.cx, cy: art.tempSeal.y * s, d: art.tempSeal.d * s, h: art.tempSeal.d * s, src: st || DISTRICT_SEALS.has(district) ? blue : "/plates/germany/seals/XX.png" });
      }
      for (const f of art.fixed ?? []) {
        if (f.kind === "hu" && !yy) continue;
        if (f.kind === "img") { seals.push({ cx: f.x * s, cy: f.y * s, d: f.d * s, h: f.d * s, src: f.src }); continue; }
        if (f.kind === "w") { seals.push({ cx: f.x * s, cy: f.y * s, d: f.d * s, h: f.d * s, src: "/plates/germany/w.png" }); continue; }
        const blue = `/plates/germany/seals/${DISTRICT_SEALS.has(district) ? "d-" + district : st ?? "XX"}${tempKind}.png`;
        seals.push({ cx: f.x * s, cy: (!yy && f.fy ? f.fy : f.y) * s, d: f.d * s, h: f.d * s, src: f.kind === "hu" ? huSrc : f.kind === "temp" ? (st || DISTRICT_SEALS.has(district) ? blue : "/plates/germany/seals/XX.png") : sealSrc });
      }
    }
    if (noSeals) {                                        // no seals, no stickers (the DIN dash stays)
      for (let i = seals.length - 1; i >= 0; i--) if (!(seals[i].src ?? "").endsWith("dash.png")) seals.splice(i, 1);
    }
    return { width, height: h, printed, art, font, chip: null, runs, seals, stickers };
  }

  // Neutral chip: white plate, dark border, text only
  const border = Math.max(1.5, h * 0.06);
  const fontSize = ((h - border * 2) * 0.74) / capH;
  const padX = h * 0.3;
  const textW = textAdvanceEm(printed) * fontSize * CONDENSE;
  const width = Math.round(textW + padX * 2 + border * 2);
  return {
    width,
    height: h,
    printed,
    art: null,
    font: "fe",
    seals: [],
    stickers: [],
    chip: { border, radius: h * 0.14 },
    runs: [{ text: printed, x0: border + padX, x1: width - border - padX, align: "center", fontSize, centerY: h / 2 }],
  };
}
