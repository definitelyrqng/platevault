"use client";

import { useMemo, useState, useCallback, useEffect, useRef } from "react";
import DescriptionField, { locationOf } from "@/app/components/DescriptionField";
import { useRouter } from "next/navigation";
import { prepareImage } from "@/app/lib/prepareImage";
import { generateReactHelpers } from "@uploadthing/react";
import type { OurFileRouter } from "@/app/lib/uploadthing";
import CarDetailsFields from "@/app/upload/CarDetailsFields";
import CompanyPicker from "@/app/components/CompanyPicker";
import ZoomImage from "@/app/components/ZoomImage";
import PlateBadge from "@/app/components/PlateBadge";
import TagPicker from "@/app/components/TagPicker";
import BelgiumPlateInput from "@/app/upload/BelgiumPlateInput";
import MilestonePopup from "@/app/components/MilestonePopup";
import Flag from "@/app/components/Flag";
import {
  BELGIUM_CATEGORIES, BELGIUM_FORMATS_FOR, BE_FORMAT_LABELS, BELGIUM_PATTERNS, padBelgiumPlate,
  BE_COLOR_CLASSES, BELGIUM_1951_ERAS,
  type BelgiumCategoryId,
} from "@/app/lib/belgiumData";

const { useUploadThing } = generateReactHelpers<OurFileRouter>();

const MAX_SIZE_MB = 25;   // the photo is shrunk in the browser before upload (see prepareImage)
const ALLOWED_TYPES = ["image/jpeg", "image/png"];

function locationTooExact(loc: string) {
  const t = loc.toLowerCase();
  const streetWords = ["straat", "laan", "weg", "rue", "avenue", "boulevard", "street", "str.", "road", "rd."];
  return streetWords.some((w) => t.includes(w)) && /\b\d{1,4}[a-z]?\b/.test(t);
}
function validateFile(f: File): string | null {
  if (!ALLOWED_TYPES.includes(f.type)) return "Only JPG and PNG files are allowed.";
  if (f.size > MAX_SIZE_MB * 1024 * 1024) return `File too large - max ${MAX_SIZE_MB} MB.`;
  return null;
}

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

/** The plates most spotters upload come first; the rest sit behind "More plate types". */
const COMMON_COUNT = 6;

export default function BelgiumUploadPage() {
  const router = useRouter();

  // ── Plate state (all lifted here) ──
  const [category, setCategory]   = useState<BelgiumCategoryId>("regular");
  const [plateText, setPlateText] = useState("");
  const [format, setFormat]       = useState<string>(BELGIUM_FORMATS_FOR["regular"][0]);
  const [era, setEra]             = useState<string>(BELGIUM_1951_ERAS[0].id);
  const [variant, setVariant]     = useState(0);
  const [plateComplete, setPlateComplete] = useState(false);
  const [moreTypes, setMoreTypes] = useState(false);

  // When user manually switches category, reset format to that category's first
  function handleCategoryChange(c: BelgiumCategoryId) {
    setCategory(c);
    setVariant(0);
    setFormat(BELGIUM_FORMATS_FOR[c][0]);
    setPlateText("");
    setEra(BELGIUM_1951_ERAS[0].id);
  }
  // Called by auto-detection in BelgiumPlateInput
  function handleCategoryDetected(c: BelgiumCategoryId) {
    if (c === category) return;
    setCategory(c);
    setFormat(BELGIUM_FORMATS_FOR[c][0]);
  }

  const [location, setLocation]       = useState("");
  const [brand, setBrand]             = useState("");
  const [model, setModel]             = useState("");
  const [generation, setGeneration]   = useState("");
  const [trim, setTrim]               = useState("");
  const [color, setColor]             = useState("");
  const [badge, setBadge]             = useState("");
  const [companyId, setCompanyId]     = useState<string | null>(null);
  const [tags, setTags]               = useState<string[]>([]);

  const [file, setFile]               = useState<File | null>(null);
  const [preview, setPreview]         = useState<string | null>(null);
  const [isDragging, setIsDragging]   = useState(false);
  const [fileError, setFileError]     = useState("");
  const [status, setStatus]           = useState<"idle"|"uploading"|"saving"|"done"|"error">("idle");
  useEffect(() => {
    if (status === "uploading") window.scrollTo({ top: 0, behavior: "smooth" });
  }, [status]);
  const [errorMsg, setErrorMsg]       = useState("");
  const [moreOpen, setMoreOpen]       = useState(false);
  const [milestoneData, setMilestoneData] = useState<{ uploadCount: number; streak: { current: number; isNewDay: boolean } } | null>(null);
  const redirectCountry = "/c/belgium";

  type ExistingSpot = { numericId: number; plateText: string; username: string; userNumericId: number };
  const [multiSpotWarning, setMultiSpotWarning] = useState<ExistingSpot | null>(null);
  const warningRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (multiSpotWarning && warningRef.current)
      warningRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [multiSpotWarning]);

  const locationWarning = useMemo(() => {
    if (!location.trim()) return "";
    return locationTooExact(locationOf(location)) ? "Keep it broad - city or area only, no street + number." : "";
  }, [location]);

  const catMeta = BELGIUM_CATEGORIES.find((c) => c.id === category);
  const plateColorClass = BE_COLOR_CLASSES[catMeta?.color ?? "red"];
  const eraData = BELGIUM_1951_ERAS.find((e) => e.id === era) ?? BELGIUM_1951_ERAS[0];

  const pat = BELGIUM_PATTERNS[category]?.[variant] ?? BELGIUM_PATTERNS[category]?.[0];
  const livePlate = pat ? padBelgiumPlate(plateText.trim(), pat) : (plateText.trim() || catMeta?.example || "1-ABC-123");
  const canSubmit =
    !!file && !fileError &&
    plateText.trim().length >= 1 && (!BELGIUM_PATTERNS[category] || plateComplete) &&
    location.trim().length >= 2 &&
    !locationWarning &&
    status === "idle";

  function handleFileSelect(f: File | null) {
    setFileError("");
    if (!f) { setFile(null); setPreview(null); return; }
    const err = validateFile(f);
    if (err) { setFileError(err); setFile(null); setPreview(null); return; }
    setFile(f);
    void prepareImage(f);   // start shrinking now so it is ready when Upload is pressed
    setPreview(URL.createObjectURL(f));
  }
  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault(); setIsDragging(false);
    const dropped = e.dataTransfer.files[0];
    if (dropped) handleFileSelect(dropped);
  }, []);

  const { startUpload } = useUploadThing("plateImageUploader");

  async function doUpload() {
    if (!file) return;
    setMultiSpotWarning(null); setStatus("uploading"); setErrorMsg("");
    try {
      const prepared = await prepareImage(file);
      if (prepared.size > 8 * 1024 * 1024) throw new Error("This photo is still over 8 MB after shrinking - please pick a smaller one.");
      const uploaded = await startUpload([prepared]);
      if (!uploaded || !uploaded[0]?.ufsUrl) throw new Error("Image upload failed - please try again.");
      const imageUrl = uploaded[0].ufsUrl;
      setStatus("saving");
      const composedType = category === "year-1951" ? `${format}__${era}` : `${category}__${format}`;
      const res = await fetch("/api/uploads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          country: "belgium",
          plateText: plateText.trim().toUpperCase(),
          plateType: composedType,
          imageUrl, location: locationOf(location), description: location.trim() || null,
          brand: brand.trim(), model: model.trim(), generation: generation.trim(),
          trim: trim.trim(), color: color.trim(), badge: badge.trim(),
          tags, companyId,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Could not save upload.");
      setStatus("done");
      const UPLOAD_MILESTONES = [1, 10, 50, 100, 500, 1000];
      const STREAK_MILESTONES = [3, 7, 14, 30, 100];
      const isMilestone = UPLOAD_MILESTONES.includes(data.uploadCount) ||
        (data.streak?.isNewDay && STREAK_MILESTONES.includes(data.streak?.current));
      if (isMilestone) {
        setMilestoneData({ uploadCount: data.uploadCount, streak: data.streak });
      } else {
        setTimeout(() => router.push(redirectCountry), 1500);
      }
    } catch (err) {
      setStatus("error");
      setErrorMsg(err instanceof Error ? err.message : "Something went wrong.");
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit || !file) return;
    setErrorMsg("");
    try {
      const checkRes = await fetch(`/api/uploads/check?plateText=${encodeURIComponent(plateText.trim())}&country=belgium`);
      if (checkRes.ok) {
        const d = await checkRes.json();
        if (d.exists) { setMultiSpotWarning(d.spot); return; }
      }
    } catch { /* proceed */ }
    await doUpload();
  }

  const composedType = category === "year-1951" ? `${format}__${era}` : `${category}__${format}`;

  const onCarDetails = useCallback((d: { brand: string; model: string; generation: string; trim: string; color: string; badge: string }) => {
    setBrand(d.brand); setModel(d.model); setGeneration(d.generation);
    setTrim(d.trim); setColor(d.color); setBadge(d.badge);
  }, []);

  const hasPhoto = !!file && !fileError;
  const hasPlate = plateText.trim().length >= 1 && (!BELGIUM_PATTERNS[category] || plateComplete);
  const hasLocation = location.trim().length >= 2 && !locationWarning;
  const missing = [!hasPhoto && "a photo", !hasPlate && "the plate number", !hasLocation && "a description"].filter(Boolean) as string[];
  const allCats = BELGIUM_CATEGORIES;
  const commonCats = allCats.slice(0, COMMON_COUNT);
  const restCats = allCats.slice(COMMON_COUNT);

  const tileFor = (cat: (typeof allCats)[number]) => {
    const active = category === cat.id;
    return (
      <button key={cat.id} type="button" onClick={() => handleCategoryChange(cat.id as BelgiumCategoryId)} aria-pressed={active}
        className={`group flex flex-col items-center gap-2 rounded-xl border p-3 text-center transition-all ${
          active ? "border-indigo-500 bg-indigo-600/10 ring-1 ring-indigo-500/50" : "border-zinc-800 bg-zinc-950/50 hover:border-zinc-600"
        }`}>
        <span className="block h-[64px] w-full overflow-hidden text-center leading-[64px]">
          <PlateBadge country="belgium" text={cat.example} plateType={`${cat.id}__${BELGIUM_FORMATS_FOR[cat.id as BelgiumCategoryId][0]}`} size="sm" />
        </span>
        <span className={`block text-sm font-medium ${active ? "text-white" : "text-zinc-300"}`}>{cat.label}</span>
      </button>
    );
  };

  return (
    <>
    <MilestonePopup data={milestoneData} onDone={() => { setMilestoneData(null); router.push(redirectCountry); }} />
    <main className="px-4 pb-16 pt-8 text-zinc-100 sm:px-6">
      <div className="mx-auto max-w-6xl">

        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-zinc-800/60 pb-5">
          <div>
            <nav className="mb-2 text-xs text-zinc-500">
              <a href="/upload" className="transition-colors hover:text-zinc-300">Upload</a>
              <span className="mx-1.5">/</span>
              <span className="text-zinc-300">Belgium</span>
            </nav>
            <h1 className="flex items-center gap-3 text-2xl font-bold tracking-tight sm:text-3xl">
              <span className="leading-none shadow ring-1 ring-black/30"><Flag iso="be" size="lg" /></span>
              Upload a Belgian plate
            </h1>
          </div>
          <a href={redirectCountry} className="text-sm text-zinc-400 transition-colors hover:text-white">Belgium gallery →</a>
        </div>

        {status === "done" && (
          <div className="mt-6 rounded-xl border border-emerald-800 bg-emerald-950/40 px-5 py-4 text-sm text-emerald-300">
            Uploaded! Taking you to the gallery…
          </div>
        )}
        {status === "error" && (
          <div className="mt-6 rounded-xl border border-red-800 bg-red-950/40 px-5 py-4 text-sm text-red-300">
            {errorMsg}
            <button type="button" onClick={() => setStatus("idle")} className="ml-3 underline">Try again</button>
          </div>
        )}

        {multiSpotWarning && (
          <div ref={warningRef} className="mt-6 space-y-3 rounded-xl border border-amber-800 bg-amber-950/30 px-5 py-4">
            <div className="flex items-start gap-3">
              <div>
                <p className="text-sm font-semibold text-amber-300">This plate has already been spotted!</p>
                <p className="mt-1 text-sm text-amber-200/70">
                  <a href={`/spot/${multiSpotWarning.numericId}`} className="underline hover:text-amber-200" target="_blank" rel="noreferrer">{multiSpotWarning.plateText}</a>{" "}was first spotted by{" "}
                  <a href={`/u/${multiSpotWarning.userNumericId}`} className="underline hover:text-amber-200" target="_blank" rel="noreferrer">@{multiSpotWarning.username}</a>. This will count as a Multi Spot.
                </p>
              </div>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => setMultiSpotWarning(null)} className="flex-1 rounded-lg border border-zinc-700 bg-zinc-900 py-2 text-sm font-medium text-zinc-300 transition-colors hover:bg-zinc-800">Cancel</button>
              <button type="button" onClick={doUpload} className="flex-1 rounded-lg border border-amber-800 bg-amber-950/60 py-2 text-sm font-medium text-amber-300 transition-colors hover:bg-amber-950">Yes, upload as Multi Spot</button>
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
                      {!moreTypes && restCats.some((r) => r.id === category) && <span className="ml-2 text-xs text-indigo-300">· {catMeta?.label} selected</span>}
                    </button>
                    {moreTypes && <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">{restCats.map(tileFor)}</div>}
                  </>
                )}
              </div>
              {catMeta?.hint && <p className="mt-4 text-xs leading-relaxed text-zinc-500"><strong className="text-zinc-300">{catMeta.label}:</strong> {catMeta.hint}</p>}
            </section>

            {/* ── 2. Plate details + live preview ── */}
            <section className="space-y-5 rounded-2xl border border-zinc-800 bg-zinc-900/40 p-5 sm:p-6">
              <StepTitle n={2} title="Plate details" done={hasPlate} />
              <div className="flex min-h-[110px] items-center justify-center rounded-xl bg-zinc-950/70 px-3 py-5">
                <div className={`max-w-full transition-opacity ${plateText.trim() ? "opacity-100" : "opacity-40"}`}>
                  <PlateBadge country="belgium" text={livePlate} plateType={composedType} size="xl" />
                </div>
              </div>
              <BelgiumPlateInput
                  category={category} era={era} format={format}
                  onCategoryDetected={handleCategoryDetected}
                  onEraDetected={setEra}
                  onFormatChange={setFormat}
                  onChange={setPlateText}
                  variant={variant} onVariantChange={setVariant} onComplete={setPlateComplete}
                />
              <p className="text-xs text-zinc-500">{BE_FORMAT_LABELS[format] ?? format}</p>
                {category === "year-1951" && (
                  <div className="mt-4 rounded-xl border border-zinc-800 bg-zinc-950/40 p-4">
                    <div className="mb-2 text-xs uppercase tracking-wider text-zinc-500">Era format reference</div>
                    <div className="space-y-1">
                      {BELGIUM_1951_ERAS.map((e) => (
                        <div key={e.id} className={`flex justify-between rounded-lg px-2 py-0.5 text-xs transition-colors ${e.id === era ? "bg-zinc-800 text-zinc-200" : "text-zinc-500"}`}>
                          <span>{e.label.split("/")[0].trim()}</span>
                          <span className="font-mono">{e.placeholder}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

            </section>

            {/* ── 4. Where & what ── */}
            <section className="space-y-5 rounded-2xl border border-zinc-800 bg-zinc-900/40 p-5 sm:p-6">
              <StepTitle n={4} title="Where &amp; what" done={hasLocation} />
              <DescriptionField value={location} onChange={setLocation} warning={locationWarning} />

              <div className="border-t border-zinc-800 pt-4">
                <CarDetailsFields onChange={onCarDetails} />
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
                    <CompanyPicker value={companyId} onChange={(id) => setCompanyId(id)} />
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
                <PlateBadge country="belgium" text={livePlate} plateType={composedType} size="sm" />
              </div>
              <div className="mt-2 text-center text-sm text-zinc-300">
                {[brand, model].filter(Boolean).join(" ") || <span className="text-zinc-600">Vehicle (optional)</span>}
              </div>
              <div className="mt-0.5 text-center text-xs text-zinc-500">{catMeta?.label}{category === "year-1951" ? ` · ${eraData.label.split("/")[1]?.trim()}` : ""}{location.trim() && ` · ${locationOf(location)}`}</div>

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
              <p className="mt-3 text-center text-[11px] text-zinc-600">Location: city + country, e.g. Brussels, Belgium.</p>
            </div>
          </aside>
        </form>
      </div>
    </main>
    </>
  );
}
