import SpotCard from "./SpotCard";
import Flag from "./Flag";
import { getCountryMeta } from "@/app/lib/countries";
import { prisma } from "@/app/lib/prisma";
import { countVehicles, countVehiclesBy } from "@/app/lib/vehicles";

export type GuideContent = {
  path: string;
  eyebrow: string;
  title: string;
  intro: string;
  sections: { heading: string; body: string }[];
  faq: { q: string; a: string }[];
  other: { href: string; label: string };
};

/** A guide page about the hobby, backed by what members have really spotted: counts, countries and the latest photos. */
export default async function SpottingGuide({ content }: { content: GuideContent }) {
  const visible = { deletedAt: null, hidden: false };
  const [rows, latest] = await Promise.all([
    prisma.upload.findMany({ where: visible, select: { id: true, country: true, plateText: true, tags: true } }),
    prisma.upload.findMany({
      where: visible,
      orderBy: { createdAt: "desc" },
      take: 8,
      select: { numericId: true, plateText: true, plateType: true, country: true, imageUrl: true, brand: true, model: true, user: { select: { username: true } }, _count: { select: { likes: true, comments: true } } },
    }),
  ]);
  const countries = [...countVehiclesBy(rows, (r) => r.country)].sort((a, b) => b[1] - a[1]);

  const jsonLd = {
    "@context": "https://schema.org", "@type": "FAQPage",
    mainEntity: content.faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  };

  return (
    <main className="mx-auto max-w-4xl px-4 pb-16 pt-8 sm:px-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <header className="border-b border-zinc-800/60 pb-7">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-indigo-400">{content.eyebrow}</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-zinc-50 sm:text-4xl">{content.title}</h1>
        <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-zinc-400">{content.intro}</p>
        <p className="mt-3 text-sm text-zinc-500">
          Spotted so far: <strong className="text-zinc-200">{rows.length.toLocaleString("en")}</strong> photos of{" "}
          <strong className="text-zinc-200">{countVehicles(rows).toLocaleString("en")}</strong> vehicles from{" "}
          <strong className="text-zinc-200">{countries.length}</strong> countries.
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <a href="/signup" className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-500">Start spotting, it&apos;s free</a>
          <a href="/countries" className="rounded-xl border border-zinc-700 bg-zinc-900 px-5 py-2.5 text-sm font-semibold text-zinc-100 transition-colors hover:border-indigo-500">Browse spots</a>
          <a href="/decode" className="rounded-xl border border-zinc-700 bg-zinc-900 px-5 py-2.5 text-sm font-semibold text-zinc-100 transition-colors hover:border-indigo-500">Decode a plate</a>
        </div>
      </header>

      <div className="mt-8 space-y-6">
        {content.sections.map((s) => (
          <section key={s.heading}>
            <h2 className="text-lg font-semibold text-zinc-100">{s.heading}</h2>
            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-zinc-400">{s.body}</p>
          </section>
        ))}
      </div>

      <section className="mt-10">
        <h2 className="mb-4 text-lg font-semibold text-zinc-100">Latest spots</h2>
        <div className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-4">
          {latest.map((u) => <SpotCard key={u.numericId} spot={u} />)}
        </div>
      </section>

      <section className="mt-10">
        <h2 className="mb-4 text-lg font-semibold text-zinc-100">License plate spotting by country</h2>
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {countries.map(([country, n]) => {
            const meta = getCountryMeta(country);
            return (
              <li key={country}>
                <a href={`/c/${country}`} className="flex items-center gap-3 rounded-xl border border-zinc-800/70 bg-zinc-900/30 px-4 py-3 text-sm transition-colors hover:border-indigo-600">
                  <Flag iso={meta.iso} size="sm" />
                  <span className="min-w-0 flex-1 truncate text-zinc-200">{meta.name} license plates</span>
                  <span className="text-xs tabular-nums text-zinc-500">{n.toLocaleString("en")} vehicles</span>
                </a>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="mt-10">
        <h2 className="mb-4 text-lg font-semibold text-zinc-100">Questions</h2>
        <dl className="space-y-3">
          {content.faq.map((f) => (
            <div key={f.q} className="rounded-2xl border border-zinc-800/70 bg-zinc-900/30 p-5">
              <dt className="text-sm font-semibold text-zinc-100">{f.q}</dt>
              <dd className="mt-1.5 text-sm leading-relaxed text-zinc-400">{f.a}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-6 text-sm text-zinc-500">
          Read next: <a href={content.other.href} className="text-indigo-300 hover:underline">{content.other.label}</a>
        </p>
      </section>
    </main>
  );
}
