import {
  GERMANY_REGIONS, GERMANY_FEDERAL_BD, GERMANY_BP_VEHICLE_TYPES, GERMANY_BW_BRANCHES, GERMANY_STATE_AUTHORITIES, RED_PLATE_CODES, MONTHS,
} from "./germanyData";
import { diplomaticCountry } from "./germanyDiplomatic";
import { germanStateOf } from "./germanySeals";
import { getAustriaPreselect1, getAustriaPreselect2 } from "./austriaData";
import { CZECH_REGIONS_2001 } from "./czechData";
import { CROATIA_REGIONS, CROATIA_DIPLOMATIC_CODES } from "./croatiaData";
import { BULGARIA_REGIONS } from "./bulgariaData";
import { getAlbaniaRegion } from "./albaniaRegions";
import { BOSNIA_DIPLOMATIC_CODES } from "./bosniaData";

/** One printed piece of a plate and what it means. */
export type DecodedPart = { text: string; title: string; detail: string };

export type Decoded = {
  country: string;            // key in COUNTRY_META
  /** what kind of plate it is, in one line ("Seasonal electric plate") */
  kind: string;
  parts: DecodedPart[];
  /** more things worth knowing */
  facts: string[];
  /** region / district code to link to the gallery of that place, if the plate has one */
  regionCode?: string;
  regionName?: string;
  /** plateType string for PlateBadge */
  plateType?: string;
  /** the plate as it is looked up in the archive (normalised) */
  text: string;
};

const STATE_NAME: Record<string, string> = {
  BB: "Brandenburg", BE: "Berlin", BW: "Baden-Württemberg", BY: "Bavaria", HB: "Bremen", HE: "Hesse", HH: "Hamburg",
  MV: "Mecklenburg-Vorpommern", NI: "Lower Saxony", NW: "North Rhine-Westphalia", RP: "Rhineland-Palatinate",
  SH: "Schleswig-Holstein", SL: "Saarland", SN: "Saxony", ST: "Saxony-Anhalt", TH: "Thuringia",
};
const REGION_BY_CODE = new Map(GERMANY_REGIONS.map((r) => [r.code, r]));
const MONTH_NAME = (n: string) => MONTHS.find((m) => m.num === n)?.label.split("– ")[1] ?? n;

const clean = (raw: string) =>
  raw.toUpperCase().replace(/[–—‐−]/g, "-").replace(/[•·]/g, " ").replace(/\s+/g, " ").trim();

// ─────────────────────────────── Germany ───────────────────────────────

const STATE_AUTH = new Map(GERMANY_STATE_AUTHORITIES.map((a) => [a.code, a]));

function districtPart(code: string): { parts: DecodedPart; regionName?: string; facts: string[] } | null {
  const r = REGION_BY_CODE.get(code);
  if (!r) return null;
  const st = germanStateOf(code);
  const facts: string[] = [];
  if (!r.active) facts.push(`The code ${code} belonged to a district that no longer exists. Since 2012 old codes can be issued again, so this plate may be recent or from the old days.`);
  return {
    parts: { text: code, title: `Registration district: ${r.name}`, detail: `${code} is the code of ${r.name}${st ? `, in ${STATE_NAME[st] ?? st}` : ""}. The district is where the car was registered.` },
    regionName: r.name,
    facts,
  };
}

function decodeGermany(t: string): Decoded | null {
  let m: RegExpMatchArray | null;

  // diplomatic: 0 73-14 (0 = diplomatic corps; B / BN on older plates)
  if ((m = t.match(/^(0|B|BN)[\s-]+(\d{2,3})[\s-]+(\d{1,3})$/))) {
    const country = diplomaticCountry(m[2]);
    return {
      country: "germany", kind: "Diplomatic plate", text: t, plateType: "de-diplomatic-single",
      parts: [
        { text: m[1], title: "Diplomatic corps", detail: m[1] === "0" ? "The leading 0 marks a vehicle of the diplomatic corps in Berlin." : `${m[1]} was the code of the former capital (Bonn); newer plates start with 0.` },
        { text: m[2], title: country ? `Country: ${country}` : "Country code", detail: country ? `${m[2]} is the code the Foreign Office gave to ${country}.` : `${m[2]} is not an assigned country or organisation code.` },
        { text: m[3], title: "Vehicle number", detail: m[3] === "1" ? "Number 1 is traditionally the car of the head of mission (the ambassador)." : "The number ranks the vehicle inside the mission; 1 is the head of mission, higher numbers are other staff." },
      ],
      facts: ["Diplomatic vehicles are exempt from German registration fees and mostly from traffic fines."],
    };
  }

  // federal agencies
  if ((m = t.match(/^BD[\s-]+(\d{1,2})[\s-]+(\d{1,4})$/))) {
    const a = GERMANY_FEDERAL_BD.find((x) => x.num === Number(m![1]));
    return {
      country: "germany", kind: "Federal government plate", text: t, plateType: "de-federal-bd-single",
      parts: [
        { text: "BD", title: "Bundesdienst", detail: "BD = a federal government vehicle." },
        { text: m[1], title: a ? `Agency: ${a.name}` : "Agency number", detail: a ? `${m[1]} is the series of the ${a.name}.` : `${m[1]} is a federal agency series we have no name for yet.` },
        { text: m[2], title: "Vehicle number", detail: "The running number of the vehicle within that agency." },
      ],
      facts: [],
    };
  }
  if ((m = t.match(/^BP[\s-]+(\d{2})[\s-]+(\d{1,4})$/))) {
    const v = GERMANY_BP_VEHICLE_TYPES.find((x) => x.code === Number(m![1]));
    return {
      country: "germany", kind: "Federal Police plate", text: t, plateType: "de-federal-bp-single",
      parts: [
        { text: "BP", title: "Bundespolizei", detail: "BP = the German Federal Police." },
        { text: m[1], title: v ? `Vehicle type: ${v.label.split("— ")[1]}` : "Vehicle type", detail: v ? `${m[1]} means ${v.label.split("— ")[1].toLowerCase()}.` : "A vehicle type code." },
        { text: m[2], title: "Vehicle number", detail: "The running number inside that vehicle type." },
      ],
      facts: [],
    };
  }
  if ((m = t.match(/^BW[\s-]+(\d)[\s-]+(\d{1,4})$/))) {
    const b = GERMANY_BW_BRANCHES.find((x) => x.num === Number(m![1]));
    return {
      country: "germany", kind: "Federal Waterways plate", text: t, plateType: "de-federal-bw-single",
      parts: [
        { text: "BW", title: "Bundeswasserstraßen", detail: "BW = the federal waterways and shipping administration." },
        { text: m[1], title: b ? `Branch: ${b.name} (${b.city})` : "Branch office", detail: b ? `${m[1]} is the ${b.name}, based in ${b.city}.` : "A branch office number." },
        { text: m[2], title: "Vehicle number", detail: "The running number of the vehicle." },
      ],
      facts: [],
    };
  }
  if ((m = t.match(/^THW[\s-]+(\d{1,5})$/))) {
    return { country: "germany", kind: "THW plate", text: t, plateType: "de-federal-thw-single",
      parts: [{ text: "THW", title: "Technisches Hilfswerk", detail: "THW = the Federal Agency for Technical Relief, Germany's civil protection and disaster-relief organisation." }, { text: m[1], title: "Vehicle number", detail: "The running number of the vehicle." }],
      facts: [] };
  }
  // military: Y-123 456 (Bundeswehr), X-1234 (NATO)
  if ((m = t.match(/^Y[\s-]+(\d{3})\s?(\d{3})$/)) || (m = t.match(/^Y[\s-]+(\d{3,6})$/))) {
    const num = m.slice(1).join("");
    return { country: "germany", kind: "Bundeswehr (military) plate", text: t, plateType: "de-military-single",
      parts: [{ text: "Y", title: "Bundeswehr", detail: "Y is the code of the German armed forces; the plate is a military vehicle." }, { text: num, title: "Vehicle number", detail: "Up to six digits, the running number of the vehicle." }],
      facts: ["Military plates have no district code and no seal."] };
  }
  if ((m = t.match(/^X[\s-]+(\d{1,4})$/))) {
    return { country: "germany", kind: "NATO headquarters plate", text: t, plateType: "de-military-nato-single",
      parts: [{ text: "X", title: "NATO", detail: "X marks vehicles of NATO headquarters and agencies in Germany." }, { text: m[1], title: "Vehicle number", detail: "Up to four digits." }],
      facts: [] };
  }
  // state authority: BYL-123456
  if ((m = t.match(/^([A-Z]{3})[\s-]+(\d{1,6})$/)) && STATE_AUTH.has(m[1])) {
    const a = STATE_AUTH.get(m[1])!;
    return { country: "germany", kind: "State authority plate", text: t, plateType: "de-state-authority-single",
      parts: [{ text: m[1], title: a.name, detail: `${m[1]} is used by ${a.name}.` }, { text: m[2], title: "Vehicle number", detail: "The running number of the vehicle." }],
      facts: [`A vehicle of the state of ${a.state}.`] };
  }

  // district + the rest
  const d = t.match(/^([A-ZÄÖÜ]{1,3})[\s-]+(.+)$/);
  if (!d) return null;
  const dp = districtPart(d[1]);
  if (!dp) return null;
  const rest = d[2];
  const base = { country: "germany", text: t, regionCode: d[1], regionName: dp.regionName } as const;

  // red plates: M 06 12345
  if ((m = rest.match(/^(0[4-7])[\s-]*(\d{1,5})$/))) {
    const red = RED_PLATE_CODES.find((c) => c.code === m![1]);
    const RED_DETAIL: Record<string, { kind: string; detail: string; facts: string[] }> = {
      "04": { kind: "Red short-term plate (old)", detail: "04 marks short-term plates (Kurzzeitkennzeichen). Until 1998 they were red like this one; today's short-term plates are different (a yellow field on the right).", facts: ["Short-term plates are for a single transfer or test trip, not for everyday driving."] },
      "05": { kind: "Red plate for inspection organisations", detail: "05 is issued to technical inspection bodies and experts (TÜV, DEKRA and similar) for test drives.", facts: ["Vehicles on 05 plates are exempt from vehicle tax."] },
      "06": { kind: "Dealer plate (red)", detail: "06 is the dealer plate: car dealers, manufacturers and workshops use it for test drives, transfers and trips to the workshop with vehicles that are not registered.", facts: ["It is not for private use or for commuting, and one plate can be used on several vehicles."] },
      "07": { kind: "Oldtimer plate (red)", detail: "07 is for owners of historic vehicles: events, test drives, transfers and trips to the workshop. It is an alternative to the H plate for occasional use.", facts: ["Red 07 plates are one of the few red plates a private person can get."] },
    };
    const rd = RED_DETAIL[m[1]];
    return { ...base, kind: rd.kind, plateType: `de-red-${m[1]}-single`,
      parts: [dp.parts, { text: m[1], title: red ? red.label.split("— ")[1] : "Red plate code", detail: rd.detail }, { text: m[2], title: "Number", detail: "Up to three more digits follow the 0x series." }],
      facts: [...dp.facts, ...rd.facts, "Red plates are not tied to one vehicle and carry no inspection sticker."] };
  }

  // short-term / export plates with a validity date: M 12345 26.11.26, CHA-259B 03/01/07, M AB 123 A 12.04.27
  if ((m = rest.match(/^(?:([A-Z]{1,3})[\s-]*)?(\d{1,6})\s*([A-Z]?)\s+(\d{2})[./\-](\d{2})[./\-](\d{2}|\d{4})$/))) {
    const yy = m[6].length === 2 ? `20${m[6]}` : m[6];
    const date = `${m[4]}.${m[5]}.${yy}`;
    const isExport = !!(m[1] || m[3]);                     // short-term plates (yellow) carry digits only
    const printed = `${m[4]}/${m[5]}/${m[6]}`;
    const plateText = `${d[1]} ${m[1] ? m[1] + " " : ""}${m[2]}${m[3]} ${m[4]}.${m[5]}.${m[6].slice(-2)}`;    // the form the upload page uses: dotted date, space after the letters
    return { ...base, text: plateText, kind: isExport ? "Export plate" : "Short-term plate", plateType: isExport ? "de-export-single" : "de-transit-5day-single",
      parts: [dp.parts, ...(m[1] ? [{ text: m[1], title: "Letters", detail: "The identification letters." }] : []),
        { text: `${m[2]}${m[3]}`, title: "Number", detail: m[3] ? "The running number; the letter is part of the series." : "The running number." },
        { text: printed, title: `Valid until ${date}`, detail: isExport ? "Export plates (Ausfuhrkennzeichen) are valid for a limited time so a vehicle can be driven out of the country; the date is the day they expire." : "Short-term plates (yellow) are valid for up to 5 days; the date is the day they expire." }],
      facts: dp.facts };
  }

  // normal family: letters, digits, E / H, "-0" transferable, season
  m = rest.match(/^([A-Z]{1,2})[\s-]*(\d{1,4})\s*([EH]?)(?:-(\d[HE]?))?(?:\s+(\d{2})\/(\d{2}))?$/);
  if (m) {
    const [, letters, digits, suffix, transfer, s1, s2] = m;
    const parts: DecodedPart[] = [dp.parts];
    parts.push({ text: letters, title: "Identification letters", detail: "One or two letters picked by the registration office (or the owner, with a wish plate). They have no meaning of their own." });
    parts.push({ text: digits, title: "Number", detail: "One to four digits." });
    const facts = [...dp.facts];
    const total = d[1].length + letters.length + digits.length + (suffix ? 1 : 0);
    if (total > 8) return null;                            // a German plate holds 8 characters at most (district + letters + digits + E/H): not a real plate
    let kind = "Regular plate";
    let cat = "regular";
    if (suffix === "E") {
      kind = "Electric vehicle plate"; cat = "electric";
      parts.push({ text: "E", title: "Electric", detail: "E marks a battery-electric, fuel-cell or plug-in-hybrid vehicle. It gives some benefits, such as free parking in some cities." });
    } else if (suffix === "H") {
      kind = "Historic (oldtimer) plate"; cat = "oldtimer";
      parts.push({ text: "H", title: "Historic vehicle", detail: "H = Historisches Kennzeichen: the vehicle is at least 30 years old and kept in original condition." });
    }
    if (transfer) {
      kind = "Transferable plate (Wechselkennzeichen)";
      parts.push({ text: `-${transfer}`, title: "Second vehicle", detail: "A Wechselkennzeichen lets one owner use one plate set alternately on two vehicles; the number after the dash belongs to the vehicle." });
    }
    if (s1 && s2) {
      const a = Number(s1), b = Number(s2);
      const valid = a >= 1 && a <= 12 && b >= 1 && b <= 12;
      kind = suffix === "E" ? "Seasonal electric plate" : suffix === "H" ? "Seasonal oldtimer plate" : "Seasonal plate";
      cat = suffix === "E" ? "seasonal-electric" : suffix === "H" ? "seasonal-h" : "seasonal";
      parts.push({ text: `${s1}/${s2}`, title: valid ? `Season: ${MONTH_NAME(s1)} to ${MONTH_NAME(s2)}` : "Season", detail: valid
        ? `A seasonal plate is only valid from ${MONTH_NAME(s1)} to ${MONTH_NAME(s2)} (both months included); outside the season the car may not be driven or parked on public roads.`
        : "The two numbers are the first and last month of the season, from 01 to 12." });
    }
    const plateType = transfer ? "de-transferable-single" : `de-${cat}-single`;
    return { ...base, kind, plateType, parts, facts };
  }

  // only digits after the district: authorities and consulates
  if ((m = rest.match(/^(\d{1,6})$/))) {
    return { ...base, kind: "Official plate (authority or consulate)", plateType: "de-official-single",
      parts: [dp.parts, { text: m[1], title: "Number only", detail: "Plates with the district code and numbers only (no letters) are used by public authorities such as police and city services, and by honorary consulates." }],
      facts: dp.facts };
  }
  return null;
}

// ─────────────────────────────── other countries ───────────────────────────────

function decodeAustria(t: string): Decoded | null {
  // diplomatic: WD-56, WK 12
  let m = t.match(/^([BGKNOSTVW][DK])[\s-]+(\d{1,4})$/);
  if (m) return { country: "austria", kind: "Diplomatic / consular plate", text: t, plateType: "at-diplomatic-single-euroband",
    parts: [{ text: m[1], title: m[1][1] === "D" ? "Diplomatic (D)" : "Consular (K)", detail: `${m[1][0]} is the federal state of registration; D marks diplomats, K consular staff.` }, { text: m[2], title: "Number", detail: "The running number of the vehicle." }], facts: [] };
  m = t.match(/^([A-ZÄÖÜ]{1,2})[\s-]*(\d{1,5})[\s-]*([A-Z]{1,2})?$/);
  if (!m) return null;
  const special = getAustriaPreselect2(m[1]);
  const district = getAustriaPreselect1(m[1]);
  if (!special && !district) return null;
  const parts: DecodedPart[] = special
    ? [{ text: m[1], title: special.name, detail: `${m[1]} marks a vehicle of: ${special.name}.` }]
    : [{ text: m[1], title: `District: ${district!.name.replace(/ District$/, "")}`, detail: `${m[1]} is the code of ${district!.name}. The district is where the car was registered.` }];
  parts.push({ text: m[2], title: "Number", detail: "Up to five digits." });
  if (m[3]) parts.push({ text: m[3], title: "Letters", detail: "One or two letters picked at registration; no meaning of their own." });
  return { country: "austria", kind: special ? "Special-service plate" : "Austrian plate", text: t, parts, facts: [], plateType: special ? "at-official-single-no-euroband" : "at-regular-single-euroband",
    regionCode: district && !special ? m[1] : undefined, regionName: district?.name.replace(/ District$/, "") };
}

function decodeCzech(t: string): Decoded | null {
  const m = t.match(/^(\d)([A-Z])([A-Z0-9])\s?(\d{4})$/);
  if (!m) return null;
  const region = CZECH_REGIONS_2001.find((r) => r.code === m[2]);
  if (!region) return null;
  return { country: "czech", kind: "Czech plate (2001 system)", text: t, plateType: "cz-car2001-single-euro",
    parts: [
      { text: m[1], title: "Series", detail: "The first digit is a running series; it has no regional meaning." },
      { text: m[2], title: `Region: ${region.name.replace(" (alt.)", "")}`, detail: `${m[2]} is the region where the vehicle was first registered: ${region.name}.` },
      { text: m[3], title: "Series character", detail: "A running digit or letter within the series." },
      { text: m[4], title: "Number", detail: "Four digits. Czech plates never use the letter O; it would be read as a zero." },
    ], facts: [], regionCode: m[2], regionName: region.name.replace(" (alt.)", "") };
}

function decodeCroatia(t: string): Decoded | null {
  let m = t.match(/^(\d{3})[\s-]+([A-Z])[\s-]+(\d{1,3})$/);
  if (m && CROATIA_DIPLOMATIC_CODES[m[1]]) return { country: "croatia", kind: "Diplomatic plate", text: t, plateType: "diplomatic__single-line",
    parts: [{ text: m[1], title: `Country: ${CROATIA_DIPLOMATIC_CODES[m[1]]}`, detail: `${m[1]} is the code of ${CROATIA_DIPLOMATIC_CODES[m[1]]}.` }, { text: m[2], title: "Category letter", detail: "A letter for the type of mission." }, { text: m[3], title: "Number", detail: "Vehicle number." }], facts: [] };
  m = t.match(/^([A-ZČĆŽŠĐ]{2})[\s-]*(\d{3,4})[\s-]*([A-ZČĆŽŠĐ]{1,2})$/);
  if (!m) return null;
  const r = CROATIA_REGIONS.find((x) => x.code === m![1]);
  if (!r) return null;
  return { country: "croatia", kind: "Croatian plate", text: t, plateType: "regular__single-line-euroband",
    parts: [{ text: m[1], title: `Town: ${r.city}`, detail: `${m[1]} is the code of ${r.city}, where the vehicle was registered.` }, { text: m[2], title: "Number", detail: "Three or four digits." }, { text: m[3], title: "Letters", detail: "One or two letters; no meaning of their own." }],
    facts: [], regionCode: m[1], regionName: r.city };
}

function decodeBulgaria(t: string): Decoded | null {
  const m = t.match(/^([A-Z]{1,2})\s?(\d{4})\s?([A-Z]{2})$/);
  if (!m) return null;
  const r = BULGARIA_REGIONS.find((x) => x.code === m[1]);
  if (!r) return null;
  return { country: "bulgaria", kind: "Bulgarian plate", text: t, plateType: "standard__single-euroband",
    parts: [{ text: m[1], title: `Province: ${r.province.replace(" Province", "")}`, detail: `${m[1]} is the code of ${r.province}, where the vehicle was registered.` }, { text: m[2], title: "Number", detail: "Four digits." }, { text: m[3], title: "Letters", detail: "Two letters; no meaning of their own." }],
    facts: [], regionCode: m[1], regionName: r.province.replace(" Province", "") };
}

function decodeAlbania(t: string): Decoded | null {
  const m = t.match(/^([A-Z]{2})\s?(\d{3})\s?([A-Z]{2})$/);
  if (!m) return null;
  const r = getAlbaniaRegion(m[1]);
  if (!r) return null;
  return { country: "albania", kind: "Albanian plate", text: t, plateType: "car-1993-single",
    parts: [{ text: m[1], title: `District: ${r.city}`, detail: `${m[1]} is the code of ${r.district}. It only appears on plates issued 1993–2010; newer Albanian plates no longer show a region.` }, { text: m[2], title: "Number", detail: "Three digits." }, { text: m[3], title: "Letters", detail: "Two letters." }],
    facts: [], regionCode: m[1], regionName: r.city };
}

function decodeBosnia(t: string): Decoded | null {
  const LETTERS = "Letters are limited to A, E, J, K, M, O and T, the seven letters that look the same in the Latin and the Cyrillic alphabet.";
  let m = t.match(/^TA[\s-]*(\d{6})$/);
  if (m) return { country: "bosnia", kind: "Taxi plate", text: t, plateType: "taxi__single-euroband",
    parts: [{ text: "TA", title: "Taxi", detail: "TA marks a taxi." }, { text: m[1], title: "Number", detail: "Six digits." }], facts: [] };
  m = t.match(/^(TT|MT)[\s-]*(\d{6})$/);
  if (m) return { country: "bosnia", kind: m[1] === "TT" ? "Testing plate" : "Portable plate", text: t, plateType: "provisional__single-euroband",
    parts: [{ text: m[1], title: m[1] === "TT" ? "Testne tablice (testing)" : "Prenosne tablice (portable)", detail: m[1] === "TT" ? "TT plates are red testing plates used on vehicles being tested or delivered." : "MT plates are red portable plates that can be moved between vehicles." }, { text: m[2], title: "Number", detail: "Six digits." }],
    facts: [] };
  m = t.match(/^(\d{2,4})[\s-]+([AEJKMOT])[\s-]+(\d{3})$/);
  if (m && BOSNIA_DIPLOMATIC_CODES[m[1]]) return { country: "bosnia", kind: "Diplomatic plate", text: t, plateType: "diplomatic__single-no-euroband",
    parts: [{ text: m[1], title: `Country: ${BOSNIA_DIPLOMATIC_CODES[m[1]]}`, detail: `${m[1]} is the code of ${BOSNIA_DIPLOMATIC_CODES[m[1]]}.` }, { text: m[2], title: "Letter", detail: LETTERS }, { text: m[3], title: "Number", detail: "Three digits." }],
    facts: ["Diplomatic plates are blue with gold lettering and have no euroband."] };
  m = t.match(/^([AEJKMOT])(\d{2})[\s-]+([AEJKMOT])[\s-]+(\d{3})$/);
  if (m) return { country: "bosnia", kind: "Bosnian plate", text: t, plateType: "regular__single-euroband",
    parts: [
      { text: `${m[1]}${m[2]}`, title: "First block: letter and two digits", detail: "The first part of the series (A00 to O99 and so on). It is just a series, not a place." },
      { text: m[3], title: "Middle letter", detail: LETTERS },
      { text: m[4], title: "Number", detail: "Three digits, counted up within the series." },
    ],
    facts: ["Since 1998 Bosnian and Herzegovinian plates are deliberately not tied to a town or canton: a plate does not tell you where the car was registered.",
      "Agricultural vehicles use the same format on a green plate, so the text alone cannot tell them apart."] };
  m = t.match(/^(\d{3})[\s-]+([AEJKMOT])[\s-]+(\d{3})$/);
  if (m) return { country: "bosnia", kind: "1998 system plate", text: t, plateType: "year-1998__single-no-euroband",
    parts: [{ text: m[1], title: "Series", detail: "Three digits. This older format was used before the reform." }, { text: m[2], title: "Letter", detail: LETTERS }, { text: m[3], title: "Number", detail: "Three digits." }], facts: [] };
  return null;
}

// ─────────────────────────────── entry point ───────────────────────────────

export const DECODER_COUNTRIES = ["germany", "austria", "czech", "croatia", "bulgaria", "albania", "bosnia"] as const;
const DECODERS: Record<string, (t: string) => Decoded | null> = {
  germany: decodeGermany, austria: decodeAustria, czech: decodeCzech, croatia: decodeCroatia, bulgaria: decodeBulgaria, albania: decodeAlbania, bosnia: decodeBosnia,
};

/** Decodes a plate. With no country, every country is tried and all matches are returned (first = most likely). */
export function decodePlate(raw: string, country?: string): Decoded[] {
  const t = clean(raw);
  if (!t || t.length > 24) return [];
  const list = country && DECODERS[country] ? [country] : [...DECODER_COUNTRIES];
  return list.map((c) => DECODERS[c](t)).filter((d): d is Decoded => !!d);
}
