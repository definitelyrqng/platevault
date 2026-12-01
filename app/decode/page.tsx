import type { Metadata } from "next";
import Flag from "@/app/components/Flag";
import PlateBadge from "@/app/components/PlateBadge";
import SpotCard from "@/app/components/SpotCard";
import { getCountryMeta } from "@/app/lib/countries";
import { DECODER_COUNTRIES, decodePlate } from "@/app/lib/plateDecode";
import { REGION_FROM_TEXT, isRegionMapCountry } from "@/app/lib/regionMaps";
import { prisma } from "@/app/lib/prisma";

export const dynamic = "force-dynamic";

export async function generateMetadata({ searchParams }: { searchParams: Promise<{ q?: string }> }): Promise<Metadata> {
  const { q } = await searchParams;
  return {
    title: "Plate Decoder — what does a license plate mean?",
    description: "Type any license plate and see what every part means: district, state, plate type, season, electric or historic marks, diplomatic country codes, federal agencies and more. Germany, Austria, Czechia, Croatia, Bulgaria, Albania, Bosnia.",
    alternates: { canonical: "/decode" },
    robots: q ? { index: false, follow: true } : undefined,     // result pages are not indexed, only the tool itself
  };
}

const EXAMPLES: { text: string; note: string }[] = [
  { text: "M-AB 1234", note: "Munich" },
  { text: "B-CD 123E", note: "Electric" },
  { text: "HH-XY 12H", note: "Oldtimer" },
  { text: "B-AB 1234 04/10", note: "Seasonal" },
  { text: "0 53-1", note: "Diplomatic" },
  { text: "BD 12-345", note: "Federal ministry" },
  { text: "Y-123 456", note: "Bundeswehr" },
  { text: "W 12345 A", note: "Vienna" },
  { text: "1A2 3456", note: "Prague" },
  { text: "ZG 1234-AB", note: "Zagreb" },
  { text: "A12-E-345", note: "Bosnia" },
];

export default async function DecodePage({ searchParams }: { searchParams: Promise<{ q?: string; c?: string }> }) {
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 24);
  const c = DECODER_COUNTRIES.includes(sp.c as never) ? (sp.c as string) : "";
  const results = q ? decodePlate(q, c || undefined) : [];
  const main = results[0] ?? null;
  const others = results.slice(1);

  // what the archive knows about this plate and its place
  let sightings: Awaited<ReturnType<typeof loadSightings>> = [];
  let placeCount: number | null = null;
  if (main) {
    sightings = await loadSightings(main.country, main.text);
    if (main.regionCode && !REGION_FROM_TEXT.has(main.country)) {
      placeCount = await prisma.upload.count({ where: { country: main.country, plateRegion: main.regionCode, deletedAt: null, hidden: false } });
    }
  }

  const field = "h-12 rounded-xl border border-zinc-700/80 bg-zinc-900 px-4 text-[15px] text-zinc-100 outline-none transition-colors focus:border-indigo-500";

  return (
    <main className="mx-auto max-w-4xl px-4 pb-16 pt-8 sm:px-6">
      <header className="border-b border-zinc-800/60 pb-6">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-indigo-400">Plate decoder</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-white sm:text-4xl">What does this plate mean?</h1>
        <p className="mt-2 max-w-2xl text-sm text-zinc-400">
          Type a license plate and see what every part says: the district and state, seasonal months, electric and historic marks,
          diplomatic country codes, federal agencies and more.
        </p>

        <form action="/decode" method="GET" role="search" className="mt-5 flex flex-wrap gap-2">
          <input name="q" defaultValue={q} autoComplete="off" autoFocus={!q} aria-label="License plate" placeholder="e.g. M-AB 1234 or 0 53-1"
            className={`${field} min-w-0 flex-1 uppercase tracking-wider placeholder:normal-case placeholder:tracking-normal placeholder:text-zinc-500`} />
          <select name="c" defaultValue={c} aria-label="Country" className={field}>
            <option value="">Any country</option>
            {DECODER_COUNTRIES.map((k) => <option key={k} value={k}>{getCountryMeta(k).name}</option>)}
          </select>
          <button type="submit" className="h-12 rounded-xl bg-indigo-600 px-6 text-sm font-semibold text-white transition-colors hover:bg-indigo-500">Decode</button>
        </form>

        <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
          <span className="text-zinc-500">Try:</span>
          {EXAMPLES.map((e) => (
            <a key={e.text} href={`/decode?q=${encodeURIComponent(e.text)}`}
              className="rounded-full border border-zinc-800 bg-zinc-900/60 px-2.5 py-1 text-zinc-300 transition-colors hover:border-indigo-600 hover:text-white">
              <span className="font-mono">{e.text}</span> <span className="text-zinc-500">· {e.note}</span>
            </a>
          ))}
        </div>
      </header>

      {q && !main && (
        <div className="mt-8 rounded-2xl border border-dashed border-zinc-800 px-6 py-12 text-center">
          <p className="text-sm font-medium text-zinc-200">We can&apos;t read “{q}” yet.</p>
          <p className="mx-auto mt-2 max-w-md text-sm text-zinc-500">
            Check the spelling, or pick the country. The decoder knows plates from {DECODER_COUNTRIES.map((k) => getCountryMeta(k).name).join(", ")}.
            Write the plate the way it is printed, with or without the dashes.
          </p>
        </div>
      )}

      {main && (
        <section className="mt-8">
          <div className="overflow-hidden rounded-3xl border border-zinc-800/70 bg-gradient-to-br from-indigo-950/30 via-zinc-900/60 to-zinc-950 p-5 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <span className="leading-none shadow ring-1 ring-black/30"><Flag iso={getCountryMeta(main.country).iso} size="lg" /></span>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">{getCountryMeta(main.country).name}</p>
                  <h2 className="text-xl font-bold text-white sm:text-2xl">{main.kind}</h2>
                </div>
              </div>
              <PlateBadge country={main.country} text={main.text} plateType={main.plateType} size="lg" />
            </div>

            <ol className="mt-6 grid gap-3">
              {main.parts.map((p, i) => (
                <li key={i} className="flex gap-4 rounded-2xl border border-zinc-800/70 bg-zinc-950/50 p-4">
                  <span className="grid h-12 min-w-14 shrink-0 place-items-center rounded-xl border border-zinc-700 bg-zinc-900 px-2 font-mono text-lg font-bold tracking-wider text-white">{p.text}</span>
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-zinc-100">{p.title}</h3>
                    <p className="mt-0.5 text-sm leading-relaxed text-zinc-400">{p.detail}</p>
                  </div>
                </li>
              ))}
            </ol>

            {main.facts.length > 0 && (
              <ul className="mt-4 space-y-1.5 text-sm text-zinc-400">
                {main.facts.map((f, i) => <li key={i} className="flex gap-2"><span className="text-indigo-400">›</span>{f}</li>)}
              </ul>
            )}

            {main.regionCode && (
              <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-zinc-800/70 pt-4 text-sm">
                <a href={`/c/${main.country}?region=${encodeURIComponent(main.regionCode)}`}
                  className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 font-medium text-zinc-100 transition-colors hover:border-indigo-500">
                  📍 {main.regionName ?? main.regionCode} plates{placeCount != null ? ` · ${placeCount.toLocaleString()} spotted` : ""}
                </a>
                {isRegionMapCountry(main.country) && (
                  <a href={`/c/${main.country}/map`} className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 font-medium text-zinc-300 transition-colors hover:border-indigo-500 hover:text-white">🗺 See it on the map</a>
                )}
              </div>
            )}
          </div>

          {others.length > 0 && (
            <p className="mt-4 text-sm text-zinc-500">
              This could also be a plate from{" "}
              {others.map((o, i) => (
                <span key={o.country}>{i > 0 && ", "}<a className="text-indigo-300 underline-offset-2 hover:underline" href={`/decode?q=${encodeURIComponent(q)}&c=${o.country}`}>{getCountryMeta(o.country).name}</a> ({o.kind.toLowerCase()})</span>
              ))}.
            </p>
          )}

          <div className="mt-8">
            <h2 className="mb-3 text-xs font-bold uppercase tracking-widest text-zinc-500">
              {sightings.length > 0 ? `This plate in the archive · ${sightings.length}` : "This plate in the archive"}
            </h2>
            {sightings.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-zinc-800 px-6 py-8 text-center text-sm text-zinc-500">
                Nobody has spotted this plate yet. <a href={`/upload/${main.country}`} className="text-indigo-300 hover:underline">Upload it →</a>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3">
                {sightings.map((u) => <SpotCard key={u.id} spot={u} showFlag={false} />)}
              </div>
            )}
          </div>
        </section>
      )}

      {!q && (
        <section className="mt-10 grid gap-4 text-sm leading-relaxed text-zinc-400 sm:grid-cols-3">
          {[
            { t: "German plates", d: "District (B, M, HH…), state, E for electric, H for historic, seasonal months, red and short-term plates, diplomatic country codes, federal ministries, police and military." },
            { t: "More countries", d: "Austrian districts and special services, Czech regions, Croatian towns, Bulgarian provinces, Albanian districts and Bosnian series." },
            { t: "Built from the archive", d: "Every result links to the plates other members spotted there, and to the region on the map." },
          ].map((b) => (
            <div key={b.t} className="rounded-2xl border border-zinc-800/70 bg-zinc-900/30 p-5">
              <h2 className="text-sm font-semibold text-zinc-100">{b.t}</h2>
              <p className="mt-1.5">{b.d}</p>
            </div>
          ))}
        </section>
      )}
    </main>
  );
}

async function loadSightings(country: string, text: string) {
  const forms = [...new Set([text, text.replace(/ /g, "-"), text.replace(/-/g, " "), text.replace(/[\s-]/g, "")])];
  return prisma.upload.findMany({
    where: { country, deletedAt: null, hidden: false, OR: forms.map((f) => ({ plateText: { equals: f, mode: "insensitive" as const } })) },
    orderBy: { createdAt: "desc" },
    take: 6,
    select: {
      id: true, numericId: true, plateText: true, plateType: true, country: true, imageUrl: true, createdAt: true, userId: true, brand: true, model: true,
      user: { select: { username: true } },
      _count: { select: { likes: true, comments: true } },
    },
  });
}
