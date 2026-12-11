import { cookies } from "next/headers";
import { prisma } from "@/app/lib/prisma";
import Flag from "@/app/components/Flag";
import PlateBadge, { formatPlateText } from "@/app/components/PlateBadge";
import SpotCard, { PhotoPill } from "@/app/components/SpotCard";
import CountryTile from "@/app/components/CountryTile";
import { getCountryMeta } from "@/app/lib/countries";
import { countVehicles, countVehiclesBy } from "@/app/lib/vehicles";

export const dynamic = "force-dynamic";

export const metadata = {
  alternates: { canonical: "/" },
  title: "Home",
  description: "Discover freshly spotted license plates from across Europe. Browse by country, follow spotters, and build your collection.",
  openGraph: { title: "PlateVault - Home", description: "Fresh plates from across Europe. Browse, follow, collect." },
};

const spotSelect = {
  id: true,
  numericId: true,
  plateText: true,
  plateType: true,
  country: true,
  imageUrl: true,
  createdAt: true,
  brand: true,
  model: true,
  user: { select: { username: true, numericId: true, avatarUrl: true } },
  _count: { select: { likes: true, comments: true } },
} as const;

const FAQ = [
  { q: "What is PlateVault?", a: "PlateVault is a free license plate spotting and car spotting community for Europe. Members upload photos of number plates, tag the car, and browse the spots by country, brand and model." },
  { q: "What is plate spotting?", a: "Plate spotting (platespotting) is the hobby of photographing and collecting vehicle license plates, often alongside car spotting. PlateVault lets you share, collect and search the plates you find." },
  { q: "Which countries does PlateVault cover?", a: "Germany, Austria, Czechia, Croatia, Bulgaria, Albania, Belgium and Bosnia, with plates drawn in each country's real format, including German seasonal, electric, oldtimer, diplomatic and military plates." },
];

async function getHomeData() {
  const visible = { deletedAt: null, hidden: false };
  const [vehicleRows, totalUsers, , covers, recent, hotSpots] = await Promise.all([
    prisma.upload.findMany({ where: visible, select: { id: true, country: true, plateText: true, tags: true } }),
    prisma.user.count(),
    Promise.resolve(null),
    // Latest photo per country - used as the country tile cover
    prisma.upload.findMany({
      where: visible,
      orderBy: { createdAt: "desc" },
      distinct: ["country"],
      select: { country: true, imageUrl: true },
    }),
    prisma.upload.findMany({
      where: visible,
      orderBy: { createdAt: "desc" },
      take: 24,
      select: spotSelect,
    }),
    // Hot: most liked in the last 7 days
    prisma.upload.findMany({
      where: { ...visible, createdAt: { gte: new Date(Date.now() - 7 * 86_400_000) } },
      orderBy: { likes: { _count: "desc" } },
      take: 4,
      select: spotSelect,
    }),
  ]);

  // vehicles, not photos: a plate spotted several times counts once (unless it is a transferred plate)
  const totalUploads = countVehicles(vehicleRows);
  const countryGroups = [...countVehiclesBy(vehicleRows, (r) => r.country)]
    .map(([country, n]) => ({ country, _count: { id: n } }))
    .sort((a, b) => b._count.id - a._count.id);
  const coverMap = Object.fromEntries(covers.map((c) => [c.country, c.imageUrl]));
  return {
    totalUploads,
    totalUsers,
    countryGroups,
    coverMap,
    recent,
    hotSpots: hotSpots.filter((s) => s._count.likes > 0),
  };
}

function SectionHeader({ title, href, linkLabel, note }: { title: string; href?: string; linkLabel?: string; note?: string }) {
  return (
    <div className="mb-5 flex items-baseline justify-between gap-4 border-t border-zinc-800 pt-3">
      <h2 className="text-base font-semibold text-zinc-100">
        {title}
        {note && <span className="ml-2 font-mono text-xs font-normal text-zinc-500">{note}</span>}
      </h2>
      {href && (
        <a href={href} className="shrink-0 font-mono text-xs text-zinc-400 transition-colors hover:text-indigo-400">
          {linkLabel ?? "View all"} →
        </a>
      )}
    </div>
  );
}

export default async function HomePage() {
  const [data, cookieStore] = await Promise.all([getHomeData(), cookies()]);
  const { totalUploads, totalUsers, countryGroups, coverMap, recent, hotSpots } = data;
  const isGuest = !cookieStore.get("pv_session")?.value;
  const examplePlate = recent[0] ? formatPlateText(recent[0].country, recent[0].plateText) : null;

  const featured = hotSpots[0] ?? recent[0] ?? null;
  const featuredIsHot = Boolean(hotSpots[0]);

  const stats = [
    { value: totalUploads, label: "photos" },
    { value: countryGroups.length, label: "countries" },
    { value: totalUsers, label: "spotters" },
  ];

  return (
    <div className="pb-16">

      {/* ─── Hero ─── */}
      <section className="hero-glow border-b border-zinc-800/60">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 pb-10 pt-10 sm:px-6 sm:pt-16 lg:grid-cols-[1.15fr_0.85fr]">
          <div>
          <h1 className="max-w-2xl text-3xl font-semibold leading-[1.1] tracking-tight text-zinc-50 sm:text-5xl">
            European license plates, photographed by the people who spotted them.
          </h1>
          <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-zinc-400">
            A free plate spotting and car spotting archive. Look up a plate, browse a country, or add the one you just saw.
          </p>

          {/* the search box is shaped like a plate */}
          <form action="/search" method="GET" role="search"
            className="mt-7 flex max-w-xl overflow-hidden rounded-md border-2 border-zinc-200 bg-white text-black shadow-sm transition-shadow focus-within:ring-2 focus-within:ring-indigo-500">
            <span aria-hidden className="grid w-11 shrink-0 place-items-center bg-[#003399] font-mono text-[11px] font-semibold tracking-wide text-white">EU</span>
            <input
              name="q"
              autoComplete="off"
              aria-label="Search a plate or user"
              placeholder={examplePlate ?? "Search a plate or user"}
              className="h-12 min-w-0 flex-1 bg-transparent px-4 font-mono text-lg font-medium uppercase tracking-widest text-black outline-none placeholder:text-zinc-400"
            />
            <button type="submit" className="bg-[#1c1b19] px-5 text-sm font-semibold text-white transition-colors hover:bg-indigo-700">
              Search
            </button>
          </form>

          <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
            <a href="/upload" className="font-medium text-zinc-100 underline decoration-indigo-500 decoration-2 underline-offset-4 hover:text-white">Upload a spot</a>
            <a href="/countries" className="text-zinc-400 transition-colors hover:text-white">Browse countries</a>
            <a href="/plate-spotting" className="text-zinc-400 transition-colors hover:text-white">What is plate spotting?</a>
            <span className="font-mono text-xs text-zinc-500">
              {stats.map((x) => `${x.value.toLocaleString()} ${x.label}`).join("  /  ")}
            </span>
          </div>
          </div>

          {featured && (
            <a href={`/spot/${featured.numericId}`} className="group hidden overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900 shadow-[0_20px_50px_-20px_rgba(0,0,0,0.6)] transition duration-300 hover:-translate-y-1 hover:border-indigo-500/60 lg:block">
              <div className="relative aspect-[4/3] overflow-hidden">
                <img src={featured.imageUrl} alt={`${featured.plateText} - ${getCountryMeta(featured.country).name}`}
                  className="h-full w-full object-cover transition duration-700 group-hover:scale-105" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                <span className="absolute left-3 top-3 rounded-md bg-black/60 px-2 py-1 font-mono text-[11px] text-white">
                  {featuredIsHot ? "most liked this week" : "latest spot"}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 p-4">
                <PlateBadge country={featured.country} text={featured.plateText} plateType={featured.plateType} size="sm" />
                <div className="min-w-0 text-right text-xs text-zinc-400">
                  <div className="truncate text-zinc-200">{[featured.brand, featured.model].filter(Boolean).join(" ") || getCountryMeta(featured.country).name}</div>
                  <div className="truncate">@{featured.user.username}</div>
                </div>
              </div>
            </a>
          )}
        </div>
      </section>

      {/* ─── Latest photos strip (edge to edge) ─── */}
      {recent.length > 0 && (
        <section aria-label="Latest photos" className="border-b border-zinc-800/60 bg-black/20">
          <div className="no-scrollbar flex gap-1 overflow-x-auto">
            {recent.map((s) => {
              const meta = getCountryMeta(s.country);
              return (
                <a key={s.id} href={`/spot/${s.numericId}`}
                  className="group relative aspect-[4/3] h-32 shrink-0 overflow-hidden bg-zinc-900 sm:h-40">
                  <img src={s.imageUrl} alt={`${s.plateText} - ${meta.name}`} loading="lazy"
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent opacity-80 transition-opacity group-hover:opacity-100" />
                  <span className="absolute left-1.5 top-1.5 leading-none shadow ring-1 ring-black/30"><Flag iso={meta.iso} size="sm" /></span>
                  <span className="absolute bottom-1.5 left-1.5">
                    <PlateBadge country={s.country} text={s.plateText} plateType={s.plateType} size="xs" />
                  </span>
                </a>
              );
            })}
          </div>
        </section>
      )}

      {/* ─── Latest plates ticker ─── */}
      {recent.length >= 4 && (
        <section aria-label="Latest plates" className="marquee border-b border-zinc-800/60">
          <div className="flex items-center">
            <div className="z-10 shrink-0 bg-zinc-950 py-2.5 pl-4 pr-3 sm:pl-6">
              <span className="font-mono text-[11px] font-medium uppercase tracking-wider text-indigo-400">Latest</span>
            </div>
            <div className="marquee-mask min-w-0 flex-1 overflow-hidden py-2.5">
              <div className="animate-marquee flex w-max items-center gap-3">
                {[...recent, ...recent].map((s, i) => (
                  <a key={`${s.id}-${i}`} href={`/spot/${s.numericId}`} aria-hidden={i >= recent.length}
                    tabIndex={i >= recent.length ? -1 : undefined}
                    className="shrink-0 opacity-85 transition hover:-translate-y-0.5 hover:opacity-100">
                    <PlateBadge country={s.country} text={s.plateText} plateType={s.plateType} size="xs" />
                  </a>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      <div className="mx-auto max-w-6xl space-y-14 px-4 pt-10 sm:px-6">

        {/* ─── Countries ─── */}
        {countryGroups.length > 0 && (
          <section>
            <SectionHeader title="Browse by country" note={String(countryGroups.length)} href="/countries" linkLabel="All countries" />
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {countryGroups.map((g) => (
                <CountryTile key={g.country} country={g.country} spots={g._count.id} coverUrl={coverMap[g.country]} />
              ))}
            </div>
          </section>
        )}

        {/* ─── Hot this week ─── */}
        {hotSpots.length > 0 && (
          <section>
            <SectionHeader title="Hot this week" note="most liked, last 7 days" />
            <div className="grid grid-cols-2 gap-x-4 gap-y-6 lg:grid-cols-4">
              {hotSpots.map((s, i) => (
                <SpotCard key={s.id} spot={s} badge={i === 0 ? <PhotoPill tone="hot">#1 this week</PhotoPill> : undefined} />
              ))}
            </div>
          </section>
        )}

        {/* ─── Latest spots ─── */}
        {recent.length > 0 && (
          <section>
            <SectionHeader title="Latest spots" href="/search" linkLabel="Search spots" />
            <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-4">
              {recent.slice(0, 12).map((s) => (
                <SpotCard key={s.id} spot={s} />
              ))}
            </div>
          </section>
        )}

        {/* ─── Join (guests only) ─── */}
        {isGuest && (
          <section className="border-t border-zinc-800 pt-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <p className="max-w-xl text-sm leading-relaxed text-zinc-400">
                Browsing is free. With an account you can upload your own spots, like and comment, keep a streak and show up on the leaderboard.
              </p>
              <div className="flex gap-2">
                <a href="/signup" className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-500">Create account</a>
                <a href="/login" className="rounded-md border border-zinc-700 px-4 py-2 text-sm font-semibold text-zinc-200 transition-colors hover:border-zinc-500">Log in</a>
              </div>
            </div>
          </section>
        )}
      </div>

      {/* ─── About (plain text for search engines and new visitors) ─── */}
      <section aria-labelledby="about-pv" className="mx-auto mt-12 max-w-6xl px-4 sm:px-6">
        <div className="border-t border-zinc-800 pt-5">
          <h2 id="about-pv" className="text-base font-semibold text-zinc-100">PlateVault: license plate spotting</h2>
          <div className="mt-3 grid gap-6 text-sm leading-relaxed text-zinc-400 md:grid-cols-2">
            <p>
              PlateVault is a free plate spotting community and number plate database. Plate spotters and car spotters upload photos of
              license plates, tag the car, model and generation, and build a searchable collection of European number plates,
              from German, Austrian, Czech and Croatian plates to Bulgarian, Albanian and more.
            </p>
            <p>
              Whether you are into carspotting, platespotting, collecting plate photos or just looking up the car behind a registration,
              you can browse by country, brand and model, follow spotters, find Multi Spots, climb the leaderboard and
              discover rare plates such as seasonal, oldtimer, electric, diplomatic and military plates.
            </p>
          </div>
          <div className="mt-6 grid gap-4 border-t border-zinc-800/70 pt-5 text-sm md:grid-cols-3">
            {FAQ.map((f) => (
              <div key={f.q}>
                <h3 className="font-semibold text-zinc-200">{f.q}</h3>
                <p className="mt-1 leading-relaxed text-zinc-400">{f.a}</p>
              </div>
            ))}
          </div>
          <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({
            "@context": "https://schema.org", "@type": "FAQPage",
            mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
          }) }} />
        </div>
      </section>
    </div>
  );
}
