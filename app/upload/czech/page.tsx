"use client";

import { useState, useCallback, useMemo, useRef, useEffect } from "react";
import DescriptionField, { locationOf } from "@/app/components/DescriptionField";
import { useRouter } from "next/navigation";
import { prepareImage } from "@/app/lib/prepareImage";
import { generateReactHelpers } from "@uploadthing/react";
import type { OurFileRouter } from "@/app/lib/uploadthing";
import CarDetailsFields from "@/app/upload/CarDetailsFields";
import CompanyPicker from "@/app/components/CompanyPicker";
import ZoomImage from "@/app/components/ZoomImage";
import TagPicker from "@/app/components/TagPicker";
import MilestonePopup from "@/app/components/MilestonePopup";
import PlateBadge from "@/app/components/PlateBadge";
import { plateArtFor } from "@/app/lib/plateLayout";
import Flag from "@/app/components/Flag";
import DescriptionInput from "@/app/components/DescriptionInput";
import {
  CZECH_REGIONS_2001,
  CZECH_REGIONS_1960,
  CZECH_REGION_NUMS,
  CZECH_SERIAL_LETTERS_1960,
  CZECH_CATEGORIES,
  CZECH_FORMATS,
  CZECH_CATEGORY_GROUPS,
  buildCzechPlateText,
  type CzechCategoryId,
} from "@/app/lib/czechData";

const { useUploadThing } = generateReactHelpers<OurFileRouter>();

const MAX_SIZE_MB = 25;   // the photo is shrunk in the browser before upload (see prepareImage)
const ALLOWED_TYPES = ["image/jpeg", "image/png"];

function validateFile(f: File): string | null {
  if (!ALLOWED_TYPES.includes(f.type)) return "Only JPG and PNG files are allowed.";
  if (f.size > MAX_SIZE_MB * 1024 * 1024) return "File too large (max 8 MB).";
  return null;
}

function locationTooExact(loc: string) {
  const t = loc.toLowerCase();
  const streetWords = ["strasse","straße","str.","street","ulice","avenue","road","gasse","allee","weg"];
  return streetWords.some((w) => t.includes(w)) && /\b\d{1,4}[a-z]?\b/.test(t);
}

function RegionPicker2001({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);
  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    if (!q) return CZECH_REGIONS_2001;
    return CZECH_REGIONS_2001.filter((r) => r.code.toLowerCase().includes(q) || r.name.toLowerCase().includes(q));
  }, [search]);
  const sel = CZECH_REGIONS_2001.find((r) => r.code === value);
  return (
    <div className="relative" ref={ref}>
      <input value={search || value} onChange={(e) => { setSearch(e.target.value); onChange(""); setOpen(true); }}
        onFocus={() => setOpen(true)} placeholder="Region…"
        className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm font-mono placeholder:font-sans placeholder:text-zinc-500 outline-none focus:border-zinc-600" />
      {value && !search && (
        <button type="button" onClick={() => { onChange(""); setSearch(""); }} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-600 hover:text-zinc-400 text-xs">✕</button>
      )}
      {open && filtered.length > 0 && (
        <div className="absolute left-0 right-0 top-full mt-1 z-30 max-h-52 overflow-y-auto rounded-xl border border-zinc-700 bg-zinc-900 shadow-xl">
          {filtered.map((r) => (
            <button key={r.code} type="button" onMouseDown={(e) => { e.preventDefault(); onChange(r.code); setSearch(""); setOpen(false); }}
              className="flex w-full items-center gap-3 px-3 py-2 text-left text-sm hover:bg-zinc-800">
              <span className="font-mono font-bold w-6 shrink-0 text-zinc-100">{r.code}</span>
              <span className="text-xs text-zinc-300">{r.name}</span>
            </button>
          ))}
        </div>
      )}
      {sel && <p className="mt-1 text-xs text-indigo-400">{sel.code} - {sel.name}</p>}
    </div>
  );
}

function RegionPicker1960({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);
  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    if (!q) return CZECH_REGIONS_1960.slice(0, 60);
    return CZECH_REGIONS_1960.filter((r) => r.code.toLowerCase().startsWith(q) || r.name.toLowerCase().includes(q)).slice(0, 60);
  }, [search]);
  const sel = CZECH_REGIONS_1960.find((r) => r.code === value);
  return (
    <div className="relative" ref={ref}>
      <input value={search || value} onChange={(e) => { setSearch(e.target.value); onChange(""); setOpen(true); }}
        onFocus={() => setOpen(true)} placeholder="District…"
        className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm font-mono placeholder:font-sans placeholder:text-zinc-500 outline-none focus:border-zinc-600" />
      {value && !search && (
        <button type="button" onClick={() => { onChange(""); setSearch(""); }} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-600 hover:text-zinc-400 text-xs">✕</button>
      )}
      {open && filtered.length > 0 && (
        <div className="absolute left-0 right-0 top-full mt-1 z-30 max-h-52 overflow-y-auto rounded-xl border border-zinc-700 bg-zinc-900 shadow-xl">
          {filtered.map((r) => (
            <button key={r.code} type="button" onMouseDown={(e) => { e.preventDefault(); onChange(r.code); setSearch(""); setOpen(false); }}
              className="flex w-full items-center gap-3 px-3 py-2 text-left text-sm hover:bg-zinc-800">
              <span className="font-mono font-bold w-8 shrink-0 text-zinc-100">{r.code}</span>
              <span className="text-xs text-zinc-300">{r.name}</span>
            </button>
          ))}
        </div>
      )}
      {sel && <p className="mt-1 text-xs text-indigo-400">{sel.code} - {sel.name}</p>}
    </div>
  );
}

const DIGITS_1_9 = ["1","2","3","4","5","6","7","8","9"];
const DIGITS_0_9 = ["0","1","2","3","4","5","6","7","8","9"];
const DEALER_LETTERS = ["A","B","C","E","F","H","J","K","L","M","P","S","T","U","X","Z"];
const OPT_CHARS = ["", ...Array.from("ABCDEFGHIJKLMNOPQRSTUVWXYZ"), ...Array.from("0123456789")];

const AVAILABLE: CzechCategoryId[] = ["car2001", "moto2001", "dealer2001", "sport2001", "oldtimer2001", "electric", "vanity", "diplomatic", "military", "export", "car1992", "foreign"];

function StepTitle({ n, title, done, children }: { n: number; title: string; done?: boolean; children?: React.ReactNode }) {
  return (
    <div className="mb-4 flex items-baseline justify-between gap-3">
      <h2 className="flex items-center gap-2.5 text-base font-semibold text-zinc-100">
        <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-bold ${
          done ? "bg-emerald-500/20 text-emerald-300" : "bg-indigo-600/20 text-indigo-300"
        }`}>{done ? "✓" : n}</span>
        {title}
      </h2>
      {children}
    </div>
  );
}

export default function CzechUploadPage() {
  const router = useRouter();
  const [category, setCategory] = useState<CzechCategoryId>("car2001");
  const [plateFormat, setPlateFormat] = useState("single-euro");
  const [firstDigit, setFirstDigit]     = useState("1");
  const [regionLetter, setRegionLetter] = useState("");
  const [optionalChar, setOptionalChar] = useState("");
  const [fourDigits, setFourDigits]     = useState("");
  const [dealerLetter, setDealerLetter] = useState("A");
  const [regionNum, setRegionNum]       = useState("01");
  const [elDigit, setElDigit]           = useState("0");
  const [diplom1, setDiplom1]           = useState("");
  const [diplom2, setDiplom2]           = useState("");
  const [custom, setCustom]             = useState("");
  const [regionCode1960, setRegionCode1960] = useState("");
  const [serialLetter, setSerialLetter]     = useState("A");
  const [num1, setNum1]                     = useState("");
  const [num2, setNum2]                     = useState("");
  const [motoType1960, setMotoType1960]     = useState("trap60");
  // the two inspection stickers (technical inspection = red, emissions = green) - some plates have them, some don't
  const [stickerTop, setStickerTop]       = useState(true);
  const [stickerBottom, setStickerBottom] = useState(true);
  const [location, setLocation]     = useState("");
  const [brand, setBrand]           = useState("");
  const [model, setModel]           = useState("");
  const [generation, setGeneration] = useState("");
  const [trim, setTrim]             = useState("");
  const [color, setColor]           = useState("");
  const [badge, setBadge]           = useState("");
  const [description, setDescription] = useState("");
  const [tags, setTags]             = useState<string[]>([]);
  const [companyId, setCompanyId]   = useState<string | null>(null);
  const [file, setFile]             = useState<File | null>(null);
  const [preview, setPreview]       = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [fileError, setFileError]   = useState("");
  const [status, setStatus]         = useState<"idle" | "uploading" | "saving" | "done" | "error">("idle");
  const [moreTypes, setMoreTypes]     = useState(false);
  const [moreOpen, setMoreOpen]       = useState(false);
  useEffect(() => {
    if (status === "uploading") window.scrollTo({ top: 0, behavior: "smooth" });
  }, [status]);
  const [errorMsg, setErrorMsg]     = useState("");
  const [milestoneData, setMilestoneData] = useState<{ uploadCount: number; streak: { current: number; isNewDay: boolean } } | null>(null);
  const [newSpotId, setNewSpotId] = useState<number | null>(null);
  type ExistingSpot = { numericId: number; plateText: string; username: string; userNumericId: number };
  const [multiSpotWarning, setMultiSpotWarning] = useState<ExistingSpot | null>(null);
  const warningRef = useRef<HTMLDivElement>(null);
  useEffect(() => { if (multiSpotWarning && warningRef.current) warningRef.current.scrollIntoView({ behavior: "smooth", block: "center" }); }, [multiSpotWarning]);
  useEffect(() => { const fmts = CZECH_FORMATS[category]; if (fmts?.length) setPlateFormat(fmts[0].id); }, [category]);

  const plateText = useMemo(() => buildCzechPlateText(category, { firstDigit, regionLetter, optionalChar, fourDigits, regionNum, dealerLetter, elDigit, diplom1, diplom2, custom, regionCode1960, serialLetter, num1, num2 }),
    [category, firstDigit, regionLetter, optionalChar, fourDigits, regionNum, dealerLetter, elDigit, diplom1, diplom2, custom, regionCode1960, serialLetter, num1, num2]);

  // dealer plates that start with F are the testing plates
  const typeCategory = category === "dealer2001" && dealerLetter === "F" ? "testing" : category;
  const baseType = category === "moto1960" ? `cz-moto1960-${motoType1960}` : `cz-${typeCategory}-${plateFormat}`;
  const hasStickers = !!plateArtFor("czech", baseType)?.stickers;      // plates that have artwork (and so inspection stickers)
  const twoStickers = hasStickers && category !== "moto2001";
  const stickerSuffix = hasStickers ? `-st${(stickerTop ? 1 : 0) + (twoStickers && stickerBottom ? 2 : 0)}` : "";
  const plateTypeStored = useMemo(() => baseType + stickerSuffix, [baseType, stickerSuffix]);
  const locationWarning = useMemo(() => { if (!location.trim()) return ""; return locationTooExact(locationOf(location)) ? "Keep it broad - city or area only." : ""; }, [location]);
  const is1960 = ["car1960","moto1960","commercial1960","agricultural1960","trailer1977"].includes(category);
  const is2001RegionBased = ["car2001","moto2001","dealer2001","sport2001","oldtimer2001","electric"].includes(category);
  const isFreeText = ["vanity","export","military","car1992","foreign"].includes(category);
  const isDiplomatic = category === "diplomatic";
  const canSubmit = !!file && !fileError && plateText.trim().length >= 2 && (category !== "vanity" || /\d/.test(plateText)) && location.trim().length >= 2 && !locationWarning && status === "idle";

  function handleFileSelect(f: File | null) {
    setFileError("");
    if (!f) { setFile(null); setPreview(null); return; }
    const err = validateFile(f);
    if (err) { setFileError(err); setFile(null); setPreview(null); return; }
    setFile(f);
    void prepareImage(f);   // start shrinking now so it is ready when Upload is pressed setPreview(URL.createObjectURL(f));
  }
  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault(); setIsDragging(false);
    const dropped = e.dataTransfer.files[0];
    if (dropped) handleFileSelect(dropped);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const { startUpload } = useUploadThing("plateImageUploader");

  async function doUpload() {
    if (!file) return;
    setMultiSpotWarning(null); setStatus("uploading"); setErrorMsg("");
    try {
      const prepared = await prepareImage(file);
      if (prepared.size > 8 * 1024 * 1024) throw new Error("This photo is still over 8 MB after shrinking - please pick a smaller one.");
      const uploaded = await startUpload([prepared]);
      if (!uploaded || !uploaded[0]?.ufsUrl) throw new Error("Image upload failed.");
      const imageUrl = uploaded[0].ufsUrl;
      setStatus("saving");
      const res = await fetch("/api/uploads", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ country: "czech", plateText: plateText.trim().toUpperCase(), plateType: plateTypeStored, imageUrl, location: locationOf(location), description: location.trim() || null,
          plateRegion: is2001RegionBased ? (regionLetter || null) : (regionCode1960 || null),
          brand: brand.trim(), model: model.trim(), generation: generation.trim(), trim: trim.trim(), color: color.trim(), badge: badge.trim(), tags, companyId, }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Could not save upload.");
      setNewSpotId(data.upload.numericId);
      setStatus("done");
      const UPLOAD_MILESTONES = [1, 10, 50, 100, 500, 1000];
      const STREAK_MILESTONES = [3, 7, 14, 30, 100];
      const isMilestone = UPLOAD_MILESTONES.includes(data.uploadCount) || (data.streak?.isNewDay && STREAK_MILESTONES.includes(data.streak?.current));
      if (isMilestone) { setNewSpotId(data.upload.numericId); setMilestoneData({ uploadCount: data.uploadCount, streak: data.streak }); }
      else { router.push(`/spot/${data.upload.numericId}`); }
    } catch (err) { setStatus("error"); setErrorMsg(err instanceof Error ? err.message : "Something went wrong."); }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit || !file) return;
    setErrorMsg("");
    try {
      const checkRes = await fetch(`/api/uploads/check?plateText=${encodeURIComponent(plateText.trim())}&country=czech`);
      if (checkRes.ok) { const checkData = await checkRes.json(); if (checkData.exists) { setMultiSpotWarning(checkData.spot); return; } }
    } catch { /* proceed */ }
    await doUpload();
  }

  const selectedCat = CZECH_CATEGORIES.find((c) => c.id === category)!;
  const formats = CZECH_FORMATS[category] ?? [];
  const previewTextColor =
    category === "dealer2001"        ? "text-green-400" :
    category === "commercial1960"    ? "text-yellow-300" :
    category === "agricultural1960"  ? "text-yellow-300" :
    category === "foreign"           ? "text-yellow-200" :
    category === "diplomatic"        ? "text-indigo-300" :
    "text-zinc-100";
  const previewBg =
    category === "commercial1960"   ? "bg-zinc-900 border-yellow-800/50" :
    category === "agricultural1960" ? "bg-zinc-900 border-yellow-800/50" :
    category === "foreign"          ? "bg-indigo-950/40 border-indigo-700/50" :
    "bg-zinc-950 border-zinc-700";

  const onCarChange = useCallback((d: { brand: string; model: string; generation: string; trim: string; color: string; badge: string }) => {
    setBrand(d.brand); setModel(d.model); setGeneration(d.generation); setTrim(d.trim); setColor(d.color); setBadge(d.badge);
  }, []);

  const hasPhoto = !!file && !fileError;
  const hasPlate = plateText.trim().length >= 2 && (category !== "vanity" || /\d/.test(plateText));
  const hasLocation = location.trim().length >= 2 && !locationWarning;
  const missing = [!hasPhoto && "a photo", !hasPlate && "the plate number", !hasLocation && "a description"].filter(Boolean) as string[];
  const availableCats = CZECH_CATEGORIES.filter((c) => AVAILABLE.includes(c.id));
  const commonCats = availableCats.slice(0, 6);
  const restCats = availableCats.slice(6);
  const optionsSummary = [formats.find((f) => f.id === plateFormat)?.label ?? "", hasStickers && stickerTop && "red sticker", twoStickers && stickerBottom && "green sticker"].filter(Boolean).join(" · ");

  const tileFor = (cat: (typeof availableCats)[number]) => {
    const active = category === cat.id;
    return (
      <button key={cat.id} type="button" onClick={() => setCategory(cat.id)} aria-pressed={active}
        className={`group flex flex-col items-center gap-2 rounded-xl border p-3 text-center transition-all ${
          active ? "border-indigo-500 bg-indigo-600/10 ring-1 ring-indigo-500/50" : "border-zinc-800 bg-zinc-950/50 hover:border-zinc-600"
        }`}>
        <span className="flex h-[64px] w-full items-center justify-center overflow-hidden">
          <PlateBadge country="czech" text={cat.example} plateType={`cz-${cat.id}-${CZECH_FORMATS[cat.id][0]?.id ?? "single"}`} size={cat.id === "moto2001" ? "md" : "sm"} />
        </span>
        <span className={`block text-sm font-medium leading-snug ${active ? "text-white" : "text-zinc-300"}`}>{cat.label}</span>
      </button>
    );
  };

  return (
    <>
      <MilestonePopup data={milestoneData} onDone={() => { setMilestoneData(null); router.push(`/spot/${newSpotId}`); }} />
      <main className="px-4 pb-16 pt-8 text-zinc-100 sm:px-6">
        <div className="mx-auto max-w-6xl">

          {/* Header */}
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-zinc-800/60 pb-5">
            <div>
              <nav className="mb-2 text-xs text-zinc-500">
                <a href="/upload" className="transition-colors hover:text-zinc-300">Upload</a>
                <span className="mx-1.5">/</span>
                <span className="text-zinc-300">Czech Republic</span>
              </nav>
              <h1 className="flex items-center gap-3 text-2xl font-bold tracking-tight sm:text-3xl">
                <span className="leading-none shadow ring-1 ring-black/30"><Flag iso="cz" size="lg" /></span>
                Upload a Czech plate
              </h1>
            </div>
            <a href="/c/czech" className="text-sm text-zinc-400 transition-colors hover:text-white">Czech Republic gallery →</a>
          </div>

          {status === "done" && (
            <div className="mt-6 rounded-xl border border-emerald-800 bg-emerald-950/40 px-5 py-4 text-sm text-emerald-300">
              Uploaded! Taking you to your spot…
            </div>
          )}
          {status === "error" && (
            <div className="mt-6 rounded-xl border border-red-800 bg-red-950/40 px-5 py-4 text-sm text-red-300">
              {errorMsg} <button type="button" onClick={() => setStatus("idle")} className="ml-3 underline">Try again</button>
            </div>
          )}

          {multiSpotWarning && (
            <div ref={warningRef} className="mt-6 rounded-2xl border border-amber-800 bg-amber-950/30 px-5 py-4 space-y-3">
              <div className="flex items-start gap-3">
                <div>
                  <p className="text-sm font-semibold text-amber-300">This plate has already been spotted!</p>
                  <p className="mt-1 text-sm text-amber-200/70">
                    <a href={`/spot/${multiSpotWarning.numericId}`} className="underline hover:text-amber-200" target="_blank" rel="noreferrer">{multiSpotWarning.plateText}</a>{" "}
                    was first spotted by <a href={`/u/${multiSpotWarning.userNumericId}`} className="underline hover:text-amber-200" target="_blank" rel="noreferrer">@{multiSpotWarning.username}</a>. This will count as a Multi Spot.
                  </p>
                </div>
              </div>
              <div className="flex gap-2">
                <button onClick={() => setMultiSpotWarning(null)} className="flex-1 rounded-xl border border-zinc-700 bg-zinc-900 py-2 text-sm font-medium text-zinc-300 hover:bg-zinc-800 transition-colors">Cancel</button>
                <button onClick={doUpload} className="flex-1 rounded-xl border border-amber-800 bg-amber-950/60 py-2 text-sm font-medium text-amber-300 hover:bg-amber-950 transition-colors">Yes, upload as Multi Spot</button>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 grid gap-6 lg:grid-cols-[1fr_340px]">
            <div className="min-w-0 space-y-6">

              {/* ── 1. Plate type - visual picker, common types first ── */}
              <section className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-5 sm:p-6">
                <StepTitle n={1} title="Which plate is it?" done />
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{commonCats.map(tileFor)}</div>
                  {restCats.length > 0 && (
                    <>
                      <button type="button" onClick={() => setMoreTypes((o) => !o)} aria-expanded={moreTypes}
                        className="rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-2 text-sm font-medium text-zinc-200 transition-colors hover:border-indigo-500 hover:text-white">
                        {moreTypes ? "Fewer plate types ↑" : `More plate types (${restCats.length}) ↓`}
                        {!moreTypes && restCats.some((r) => r.id === category) && <span className="ml-2 text-xs text-indigo-300">· {selectedCat.label} selected</span>}
                      </button>
                      {moreTypes && <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">{restCats.map(tileFor)}</div>}
                    </>
                  )}
                </div>
                <p className="mt-4 text-xs leading-relaxed text-zinc-500">
                  <strong className="text-zinc-300">{selectedCat.label}:</strong> {selectedCat.hint}{" "}
                  <span className="font-mono text-zinc-600">e.g. {selectedCat.example}</span>
                </p>
              </section>

              {/* ── 2. Plate details + live preview ── */}
              <section className="space-y-5 rounded-2xl border border-zinc-800 bg-zinc-900/40 p-5 sm:p-6">
                <StepTitle n={2} title="Plate details" done={hasPlate} />
                <div className={`flex min-h-[110px] items-center justify-center rounded-xl border px-3 py-5 ${previewBg}`}>
                  <div className={`max-w-full transition-opacity ${plateText.trim() ? "opacity-100" : "opacity-40"}`}>
                    <PlateBadge country="czech" text={plateText.trim() || selectedCat.example} plateType={plateTypeStored} size="xl" />
                  </div>
                </div>

                <div>
                {/* 2001 car / foreign */}
                {(category === "car2001" || category === "foreign") && (
                  <div className="grid grid-cols-4 gap-2">
                    <div>
                      <label className="mb-1 block text-xs text-zinc-500">Digit</label>
                      <select value={firstDigit} onChange={(e) => setFirstDigit(e.target.value)} className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm font-mono outline-none focus:border-zinc-600">
                        {DIGITS_1_9.map((v) => <option key={v} value={v}>{v}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs text-zinc-500">Region</label>
                      <RegionPicker2001 value={regionLetter} onChange={setRegionLetter} />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs text-zinc-500">3rd char</label>
                      <select value={optionalChar} onChange={(e) => setOptionalChar(e.target.value)} className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm font-mono outline-none focus:border-zinc-600">
                        {OPT_CHARS.map((v) => <option key={v} value={v}>{v === "" ? "—" : v}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs text-zinc-500">4 digits</label>
                      <input value={fourDigits} onChange={(e) => setFourDigits(e.target.value.replace(/[^A-Z0-9]/gi,"").slice(0,4).toUpperCase())}
                        placeholder="3165" maxLength={4} className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm font-mono outline-none focus:border-zinc-600" />
                    </div>
                  </div>
                )}

                {/* 2001 motorcycle */}
                {category === "moto2001" && (
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="mb-1 block text-xs text-zinc-500">Digit</label>
                      <select value={firstDigit} onChange={(e) => setFirstDigit(e.target.value)} className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm font-mono outline-none focus:border-zinc-600">
                        {DIGITS_1_9.map((v) => <option key={v} value={v}>{v}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs text-zinc-500">Region</label>
                      <RegionPicker2001 value={regionLetter} onChange={setRegionLetter} />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs text-zinc-500">4 digits</label>
                      <input value={fourDigits} onChange={(e) => setFourDigits(e.target.value.replace(/[^A-Z0-9]/gi,"").slice(0,4).toUpperCase())}
                        placeholder="0128" maxLength={4} className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm font-mono outline-none focus:border-zinc-600" />
                    </div>
                  </div>
                )}

                {/* Dealer */}
                {category === "dealer2001" && (
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="mb-1 block text-xs text-zinc-500">Region letter <span className="text-zinc-600">(F = testing plate)</span></label>
                      <select value={dealerLetter} onChange={(e) => setDealerLetter(e.target.value)} className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm font-mono text-green-400 outline-none focus:border-zinc-600">
                        {DEALER_LETTERS.map((v) => <option key={v} value={v}>{v}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs text-zinc-500">4 digits</label>
                      <input value={fourDigits} onChange={(e) => setFourDigits(e.target.value.replace(/[^A-Z0-9]/gi,"").slice(0,4).toUpperCase())}
                        placeholder="5912" maxLength={4} className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm font-mono text-green-400 outline-none focus:border-zinc-600" />
                    </div>
                  </div>
                )}

                {/* Sport / Oldtimer */}
                {(category === "sport2001" || category === "oldtimer2001") && (
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="mb-1 block text-xs text-zinc-500">Region (01–14)</label>
                      <select value={regionNum} onChange={(e) => setRegionNum(e.target.value)} className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm font-mono outline-none focus:border-zinc-600">
                        {CZECH_REGION_NUMS.map((r) => <option key={r.code} value={r.code}>{r.code} - {r.name}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs text-zinc-500">4 digits</label>
                      <input value={fourDigits} onChange={(e) => setFourDigits(e.target.value.replace(/[^A-Z0-9]/gi,"").slice(0,4).toUpperCase())}
                        placeholder={category === "sport2001" ? "0466" : "1621"} maxLength={4} className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm font-mono outline-none focus:border-zinc-600" />
                    </div>
                  </div>
                )}

                {/* Electric */}
                {category === "electric" && (
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="mb-1 block text-xs text-zinc-500">EL + digit</label>
                      <div className="flex items-center gap-2">
                        <span className="rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm font-mono text-zinc-400 shrink-0">EL</span>
                        <select value={elDigit} onChange={(e) => setElDigit(e.target.value)} className="flex-1 rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm font-mono outline-none focus:border-zinc-600">
                          {DIGITS_0_9.map((v) => <option key={v} value={v}>{v}</option>)}
                        </select>
                      </div>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs text-zinc-500">Number (e.g. 06AC)</label>
                      <input value={fourDigits} onChange={(e) => setFourDigits(e.target.value.replace(/[^A-Z0-9]/gi,"").slice(0,4).toUpperCase())}
                        placeholder="06AC" maxLength={4} className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm font-mono outline-none focus:border-zinc-600" />
                    </div>
                  </div>
                )}

                {/* Diplomatic */}
                {isDiplomatic && (
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="mb-1 block text-xs text-zinc-500">{plateFormat === "single-euro" ? "Country code (3 digits)" : "Letters (3)"}</label>
                      <input value={diplom1} onChange={(e) => setDiplom1(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g,"").slice(0,3))}
                        placeholder={plateFormat === "single-euro" ? "017" : "DDO"} maxLength={3} className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm font-mono outline-none focus:border-zinc-600" />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs text-zinc-500">{plateFormat === "single-euro" ? "CD + number" : "Digits (4)"}</label>
                      <input value={diplom2} onChange={(e) => setDiplom2(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g,"").slice(0,4))}
                        placeholder={plateFormat === "single-euro" ? "CD75" : "0529"} maxLength={4} className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm font-mono outline-none focus:border-zinc-600" />
                    </div>
                  </div>
                )}

                {/* Vanity / Export */}
                {isFreeText && (
                  <input value={custom} onChange={(e) => setCustom(e.target.value.toUpperCase().replace(/[^A-Z0-9 ]/g, "").slice(0, category === "vanity" ? 9 : 9))}
                    placeholder={category === "vanity" ? "AYA V4ULT" : category === "export" ? "6SN X4E" : category === "military" ? "022 61-25" : category === "foreign" ? "SUJ 22-45" : category === "car1992" ? "ALA 40-11" : "TEXT"} maxLength={9}
                    className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm font-mono outline-none focus:border-zinc-600" />
                )}

                {/* 1960 system */}
                {is1960 && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="mb-1 block text-xs text-zinc-500">District code</label>
                        <RegionPicker1960 value={regionCode1960} onChange={setRegionCode1960} />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs text-zinc-500">Letter (A–V)</label>
                        <select value={serialLetter} onChange={(e) => setSerialLetter(e.target.value)} className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm font-mono outline-none focus:border-zinc-600">
                          {CZECH_SERIAL_LETTERS_1960.map((l) => <option key={l} value={l}>{l}</option>)}
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-xs text-zinc-500">Number (XX-YY)</label>
                        <div className="flex items-center gap-1">
                          <input value={num1} onChange={(e) => setNum1(e.target.value.replace(/\D/g,"").slice(0,2))} placeholder="47" maxLength={2} className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-2 py-2 text-sm font-mono outline-none focus:border-zinc-600" />
                          <span className="text-zinc-500 shrink-0">-</span>
                          <input value={num2} onChange={(e) => setNum2(e.target.value.replace(/\D/g,"").slice(0,2))} placeholder="69" maxLength={2} className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-2 py-2 text-sm font-mono outline-none focus:border-zinc-600" />
                        </div>
                      </div>
                    </div>
                    {category === "moto1960" && (
                      <div>
                        <label className="mb-1 block text-xs text-zinc-500">Plate style</label>
                        <div className="grid grid-cols-1 gap-1.5">
                          {[
                            { id: "trap60", label: "Two-row trapezoidal (1960)", rental: false },
                            { id: "trap86", label: "Two-row trapezoidal (1986)", rental: false },
                            { id: "rect94", label: "Two-row rectangular (1994)", rental: false },
                            { id: "rect99", label: "Two-row rectangular (1999)", rental: false },
                            { id: "rent99", label: "Two-row rectangular - Rental (1999)", rental: true },
                          ].map((t) => (
                            <button key={t.id} type="button" onClick={() => setMotoType1960(t.id)}
                              className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-sm transition-all ${motoType1960 === t.id ? "border-indigo-600 bg-indigo-950/50 text-indigo-200" : "border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-600"}`}>
                              <span className={t.rental ? "text-red-400" : ""}>{t.label}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
                </div>

                {/* Options: format and inspection stickers (closed by default) */}
                {(formats.length > 1 && category !== "moto1960" || hasStickers) && (
                  <details className="group rounded-xl border border-zinc-800 bg-zinc-950/40">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm [&::-webkit-details-marker]:hidden">
                      <span className="font-medium text-zinc-200">Plate options</span>
                      <span className="flex min-w-0 items-center gap-2 text-xs text-zinc-500">
                        <span className="truncate">{optionsSummary}</span>
                        <span className="transition-transform group-open:rotate-180" aria-hidden="true">▾</span>
                      </span>
                    </summary>
                    <div className="space-y-5 border-t border-zinc-800 px-4 py-4">
                {/* Format picker */}
                {formats.length > 1 && category !== "moto1960" && (
                  <>
                    <div>
                      <span className="block text-sm text-zinc-300 mb-2">Plate format</span>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {formats.map((f) => (
                          <button key={f.id} type="button" onClick={() => setPlateFormat(f.id)}
                            className={`rounded-xl border px-3 py-2 text-left text-sm transition-all ${plateFormat === f.id ? "border-indigo-600 bg-indigo-950/50 text-indigo-200" : "border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-600"}`}>
                            {f.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </>
                )}
                      {hasStickers && (
                        <div>
                          <span className="mb-2 block text-sm text-zinc-300">Inspection stickers</span>
                          <div className="flex flex-wrap gap-2 text-xs">
                            <button type="button" aria-pressed={stickerTop} onClick={() => setStickerTop((v) => !v)}
                              className={`rounded-full border px-3 py-1.5 transition-colors ${stickerTop ? "border-red-500/60 bg-red-950/40 text-red-200" : "border-zinc-700 text-zinc-500 hover:border-zinc-500"}`}>
                              {stickerTop ? "✓" : "+"} Red sticker
                            </button>
                            {twoStickers && (
                              <button type="button" aria-pressed={stickerBottom} onClick={() => setStickerBottom((v) => !v)}
                                className={`rounded-full border px-3 py-1.5 transition-colors ${stickerBottom ? "border-emerald-500/60 bg-emerald-950/40 text-emerald-200" : "border-zinc-700 text-zinc-500 hover:border-zinc-500"}`}>
                                {stickerBottom ? "✓" : "+"} Green sticker
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  </details>
                )}
              </section>

              {/* ── 4. Where & what ── */}
              <section className="space-y-5 rounded-2xl border border-zinc-800 bg-zinc-900/40 p-5 sm:p-6">
                <StepTitle n={4} title="Where &amp; what" done={hasLocation} />
                <DescriptionField value={location} onChange={setLocation} warning={locationWarning} />

                <div className="border-t border-zinc-800 pt-4">
                  <CarDetailsFields onChange={onCarChange} />
                </div>

                <div className="border-t border-zinc-800 pt-4">
                  <button type="button" onClick={() => setMoreOpen((v) => !v)}
                    className="flex w-full items-center justify-between text-sm font-medium text-zinc-300 hover:text-white" aria-expanded={moreOpen}>
                    <span>More details <span className="text-xs font-normal text-zinc-600">— tags, company (optional)</span></span>
                    <span className={`transition-transform ${moreOpen ? "rotate-180" : ""}`}>▾</span>
                  </button>
                  <div className={moreOpen ? "mt-4 space-y-4" : "hidden"}>
                    <div>
                      <p className="mb-1.5 text-xs font-medium uppercase tracking-wider text-zinc-500">Transport company</p>
                      <CompanyPicker value={companyId} onChange={(id: string | null) => setCompanyId(id)} />
                    </div>
                    <TagPicker selected={tags} onChange={setTags} />
                  </div>
                </div>
              </section>
            </div>

            {/* ── Photo + summary (sticky on desktop) ── */}
            <aside className="space-y-4 lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:self-start lg:overflow-y-auto">
              <section className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-5 sm:p-6">
                <StepTitle n={3} title="Photo" done={hasPhoto}>
                  <span className="text-xs text-zinc-500">JPG or PNG, max {MAX_SIZE_MB} MB</span>
                </StepTitle>
                <label
                  onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={onDrop}
                  className={`relative flex cursor-pointer flex-col items-center justify-center overflow-hidden rounded-xl border-2 border-dashed transition-colors ${
                    isDragging ? "border-indigo-400 bg-indigo-950/30" : fileError ? "border-red-800 bg-red-950/20" : "border-zinc-700 bg-zinc-950/40 hover:border-zinc-500"
                  }`}
                  style={{ minHeight: preview ? "auto" : "170px" }}
                >
                  {preview ? (
                    <div className="group relative w-full">
                      <ZoomImage src={preview} alt="Preview" className="rounded-lg" />
                      <div className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-lg bg-zinc-950/0 transition-colors group-hover:bg-zinc-950/50">
                        <span className="text-xs text-zinc-200 opacity-0 transition-opacity group-hover:opacity-100">Click to change</span>
                      </div>
                    </div>
                  ) : (
                    <div className="px-4 py-8 text-center">
                      <div className="text-sm text-zinc-300">Drop your photo here, or <span className="text-indigo-300 underline">browse</span></div>
                      <div className="mt-1 text-xs text-zinc-500">Make sure the plate is readable</div>
                    </div>
                  )}
                  <input type="file" accept="image/jpeg,image/png" className="sr-only" onChange={(e) => handleFileSelect(e.target.files?.[0] ?? null)} />
                </label>
                {fileError && <p className="mt-1.5 text-xs text-red-400">{fileError}</p>}
              </section>

              <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5">
                <div className="mb-3 text-xs font-semibold uppercase tracking-wider text-zinc-500">Your spot</div>
                <div className={`mt-3 flex justify-center ${plateText.trim() ? "" : "opacity-40"}`}>
                  <PlateBadge country="czech" text={plateText.trim() || selectedCat.example} plateType={plateTypeStored} size="sm" />
                </div>
                <div className="mt-2 text-center text-sm text-zinc-300">
                  {[brand, model].filter(Boolean).join(" ") || <span className="text-zinc-600">Vehicle (optional)</span>}
                </div>
                <div className="mt-0.5 text-center text-xs text-zinc-500">{selectedCat.label}{location.trim() && ` · ${locationOf(location)}`}</div>

                <ul className="mt-4 space-y-1.5 border-t border-zinc-800 pt-4 text-sm">
                  {[
                    { ok: hasPhoto, label: "Photo" },
                    { ok: hasPlate, label: "Plate number" },
                    { ok: hasLocation, label: "Description" },
                  ].map((c) => (
                    <li key={c.label} className={`flex items-center gap-2 ${c.ok ? "text-zinc-300" : "text-zinc-500"}`}>
                      <span className={`grid h-4 w-4 place-items-center rounded-full text-[10px] ${c.ok ? "bg-emerald-500/20 text-emerald-300" : "bg-zinc-800 text-zinc-600"}`}>
                        {c.ok ? "✓" : ""}
                      </span>
                      {c.label}
                    </li>
                  ))}
                </ul>

                <button type="submit" disabled={!canSubmit}
                  className="mt-4 w-full rounded-xl bg-indigo-600 py-3 text-sm font-semibold text-white transition-colors hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-40">
                  {status === "uploading" ? "Uploading image…" : status === "saving" ? "Saving…" : "Upload spot"}
                </button>
                {status === "idle" && missing.length > 0 && (
                  <p className="mt-2 text-center text-xs text-zinc-500">
                    Add {missing.length > 1 ? `${missing.slice(0, -1).join(", ")} and ${missing[missing.length - 1]}` : missing[0]} to upload.
                  </p>
                )}
              </div>
            </aside>
          </form>
        </div>
      </main>
    </>
  );
}
