import { BELGIUM_CATEGORIES, parseBelgiumPlateType } from "./belgiumData";
import { BOSNIA_CATEGORIES, parseBosniaPlateType } from "./bosniaData";
import { BULGARIA_CATEGORIES, parseBulgariaPlateType } from "./bulgariaData";
import { CROATIA_CATEGORIES, parseCroatiaPlateType } from "./croatiaData";
import { CZECH_CATEGORIES, CZECH_FORMATS, type CzechCategoryId } from "./czechData";
/**
 * Short, human-friendly plate type names for badges, filter chips and links.
 *
 * Stored plateType IDs differ per country ("car-2011-standard",
 * "at-regular-single-euroband", "cz-car2001-single-euro", "de-red-06" …).
 * plateTypeLabel() turns any of them into something normal like
 * "2011 Series", "Electric", "Red 06 · Trade" or "Standard · Two-line".
 * The everyday plate of a country is simply "Standard".
 */

/** Countries whose IDs need hand-written names. */
const EXACT: Record<string, Record<string, string>> = {
  albania: {
    "car-2011-standard":   "2011 Series",
    "car-2011-double":     "2011 Series · Two-line",
    "car-2011-us":         "2011 Series · US-size",
    "car-2011-us-line":    "2011 Series · US-size, one line",
    "moto-2011":           "2011 Motorcycle",
    "trailer-2011-single": "2011 Trailer",
    "trailer-2011-double": "2011 Trailer · Two-line",
    "car-1993-single":     "1993 Series",
  },
};

/** Category part of the ID → name. Longest keys are matched first. */
const CATEGORIES: Record<string, string> = {
  "seasonal-h":    "Seasonal Oldtimer",
  "seasonal-electric": "Seasonal Electric",
  "transit-5day":  "Short-term",
  "electric-vanity": "Electric Personalised",
  "federal-bd":    "Federal Agency",
  "federal-bp":    "Federal Police",
  "federal-bw":    "Federal Waterways",
  "federal-thw":   "Federal Relief (THW)",
  "red-04":        "Red 04 · Short-term",
  "red-05":        "Red 05 · Inspection",
  "red-06":        "Red 06 · Dealer",
  "red-07":        "Red 07 · Oldtimer",
  "dealer-1947":   "Dealer (1947)",
  "car2001":       "2001 Series",
  "1947":          "1947 Series",
  regular:         "Standard",
  electric:        "Electric",
  export:          "Export",
  oldtimer:        "Oldtimer",
  seasonal:        "Seasonal",
  transferable:    "Transferable",
  military:        "Military",
  official:        "Official",
  diplomatic:      "Diplomatic",
  provisional:     "Provisional",
  dealer:          "Dealer",
  vanity:          "Personalised",
  din:             "DIN (pre-2000)",
  car:             "Standard",
};

/** Format part of the ID → suffix. Single-line with Euroband is the default and adds nothing. */
const FORMATS: Array<[RegExp, string]> = [
  [/(^|-)(two-line|double)(-|$)/, "Two-line"],
  [/(^|-)us(-|$)/, "US-size"],
  [/(^|-)moto(-|$)/, "Motorcycle"],
  [/(^|-)repeater(-|$)/, "Repeater"],
  [/(^|-)no-euroband(-|$)/, "No Euroband"],
];

const COUNTRY_PREFIX = /^(de|at|al|be|ba|bg|hr|cz)-/i;

export function plateTypeLabel(country: string, type: string | null | undefined): string | null {
  if (!type) return null;
  type = type.replace(/-ns$/, "").replace(/-hu(\d\d|0)$/, "").replace(/-short$/, "");                            // German inspection sticker suffix
  // Czech plates: "cz-<category>-<layout>", optionally ending in "-st0..3" (which inspection stickers are on the plate)
  if (country.toLowerCase() === "czech") {
    const t = type.replace(/-st[0-3]$/, "").replace(/^cz-vanity-single$/, "cz-vanity-single-euro");
    const m = t.match(/^cz-([a-z0-9]+)-(single|two|us|turq|blue)(-euro)?$/);
    if (m) {
      const [, catId, layout, euro] = m;
      if (catId === "testing") return "Testing" + (layout === "two" ? " · Two-line" : "") + (euro ? "" : " · No euroband");
      const cat = CZECH_CATEGORIES.find((c) => c.id === catId);
      if (cat) {
        const hasEuro = (CZECH_FORMATS[cat.id as CzechCategoryId] ?? []).some((f) => f.id.endsWith("-euro"));
        return cat.label + (layout === "two" ? " · Two-line" : layout === "us" ? " · US-size" : "") + (hasEuro && !euro ? " · No euroband" : "");
      }
    }
    type = t;
  }
  if (country.toLowerCase() === "croatia") {
    const { category, format } = parseCroatiaPlateType(type);
    if (category) {
      const base = CROATIA_CATEGORIES.find((c) => c.id === category)?.label ?? category;
      return base + (/euroband/.test(format) ? "" : " · No euroband") + (/two-line/.test(format) ? " · Two-line" : "") + (/triple/.test(format) ? " · Triple row" : "");
    }
  }
  if (country.toLowerCase() === "bulgaria") {
    const { category, format } = parseBulgariaPlateType(type);
    if (category) {
      const base = BULGARIA_CATEGORIES.find((c) => c.id === category)?.label ?? category;
      const flag = /flag/.test(format) && category !== "military";      // military plates always have the flag
      return base + (flag ? " · Flag" : "") + (/two-line/.test(format) ? " · Two-line" : "");
    }
  }
  if (country.toLowerCase() === "bosnia") {
    const parsed = parseBosniaPlateType(type);
    const format = parsed.format;
    // spots saved before categories were stored: the white no-euroband plates are the 1998 system
    const category = parsed.category ?? (/no-euroband/.test(format) ? "year-1998" : null);
    if (category) {
      const base = category === "regular" ? "Standard" : (BOSNIA_CATEGORIES.find((c) => c.id === category)?.label ?? category);
      return /two-line/.test(format) ? `${base} · Two-line` : base;
    }
  }
  if (country.toLowerCase() === "belgium") {
    const { category, format } = parseBelgiumPlateType(type);
    if (category) {
      const base = category === "regular" ? "Standard" : (BELGIUM_CATEGORIES.find((c) => c.id === category)?.label ?? category);
      return /two-line/.test(format) ? `${base} · Two-line` : base;
    }
  }
  const exact = EXACT[country.toLowerCase()]?.[type];
  if (exact) return exact;

  let rest = type.toLowerCase().replace(COUNTRY_PREFIX, "");
  // these Austrian plates never have a euroband, so "No Euroband" would just be noise
  const neverEuro = country.toLowerCase() === "austria" && /^(provisional|dealer|export|1947|official)(-|$)/.test(rest);

  // Category: first matching key at the start of the remaining ID
  let category = "";
  for (const key of Object.keys(CATEGORIES).sort((a, b) => b.length - a.length)) {
    if (rest === key || rest.startsWith(key + "-")) {
      category = CATEGORIES[key];
      rest = rest.slice(key.length).replace(/^-/, "");
      break;
    }
  }

  const suffixes = FORMATS.filter(([re]) => re.test(rest)).map(([, label]) => label).filter((l) => !(neverEuro && l === "No Euroband"));

  // Unknown leftover words (not just format words) — show them title-cased so nothing is lost
  const formatWords = /^(single|single-line|line|euroband|no-euroband|euro|dash|two-line|double|us|moto|repeater|din)$/;
  const leftover = rest.split("-").filter((w) => w && !formatWords.test(w) && w !== "no" && w !== "line" && w !== "two");
  if (!category && leftover.length) {
    category = leftover.join(" ").replace(/\b\w/g, (c) => c.toUpperCase());
  }

  return [category || "Standard", ...suffixes].join(" · ");
}
