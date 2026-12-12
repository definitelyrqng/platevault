import { prisma } from "@/app/lib/prisma";
import { getSessionUser } from "@/app/lib/session";
import { notFound } from "next/navigation";
import { toSlug, yearSpan } from "@/app/lib/chassis";
import { countVehiclesBy } from "@/app/lib/vehicles";
import { AddModelButton, DeleteBrandButton, DeleteModelButton, RenameBrandButton, RenameModelButton } from "../CatalogAdminControls";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ brand: string }> }) {
  const { brand } = await params;
  const name = brand.charAt(0).toUpperCase() + brand.slice(1);
  return {
    title: name,
    description: `Browse all spotted license plates for ${name} vehicles on PlateVault.`,
    openGraph: { title: `${name} · PlateVault`, description: `Every ${name} plate spotted on PlateVault.` },
  };
}

type GenRow = { id: number; name: string };
type ModelRow = { id: number; name: string; generations: GenRow[] };
type BrandRow = { id: number; name: string; models: ModelRow[] };

// natural order: A3 < A4 < A10, "1 Series" < "3 Series" < "X1"
const natural = (a: string, b: string) => a.localeCompare(b, "en", { numeric: true, sensitivity: "base" });
const groupOf = (name: string) => (/^[0-9]/.test(name) ? "0-9" : name.charAt(0).toUpperCase());

export default async function BrandPage({ params, searchParams }: { params: Promise<{ brand: string }>; searchParams: Promise<{ sort?: string }> }) {
  const { brand: brandSlug } = await params;
  const sortBySpots = (await searchParams).sort === "spots";

  const [currentUser, allBrands] = await Promise.all([
    getSessionUser(),
    (prisma as any).carBrand.findMany({
      orderBy: { name: "asc" },
      include: { models: { orderBy: { name: "asc" }, include: { generations: { orderBy: { name: "asc" }, select: { id: true, name: true } } } } },
    }) as Promise<BrandRow[]>,
  ]);
  const brand = allBrands.find((b) => toSlug(b.name) === brandSlug);
  if (!brand) return notFound();
  const isSuperAdmin = currentUser?.role === "SUPERADMIN";

  const visible = { brand: brand.name, deletedAt: null, hidden: false };
  const [modelCounts, covers] = await Promise.all([
    prisma.upload.findMany({ where: { ...visible, model: { not: null } }, select: { id: true, country: true, plateText: true, tags: true, model: true } }),
    prisma.upload.findMany({
      where: { ...visible, model: { not: null } },
      orderBy: { createdAt: "desc" },
      distinct: ["model"],
      select: { model: true, imageUrl: true },
    }),
  ]);
  const countByModel = countVehiclesBy(modelCounts, (r) => r.model);   // vehicles, not photos
  const coverByModel = new Map(covers.map((r) => [r.model ?? "", r.imageUrl]));
  const totalSpots = [...countByModel.values()].reduce((a, b) => a + b, 0);
  const totalGens = brand.models.reduce((n, m) => n + m.generations.length, 0);

  // Default: A-Z in natural order, under letter headings. Alternative: most spotted first.
  const models = [...brand.models].sort(
    sortBySpots
      ? (a, b) => (countByModel.get(b.name) ?? 0) - (countByModel.get(a.name) ?? 0) || natural(a.name, b.name)
      : (a, b) => natural(a.name, b.name),
  );
  const groups: { key: string; models: ModelRow[] }[] = [];
  if (sortBySpots) groups.push({ key: "", models });
  else for (const m of models) {
    const key = groupOf(m.name);
    const last = groups[groups.length - 1];
    if (last && last.key === key) last.models.push(m); else groups.push({ key, models: [m] });
  }
  const pill = (active: boolean) => `rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${active ? "bg-indigo-600 text-white" : "border border-zinc-800 text-zinc-400 hover:border-zinc-600 hover:text-zinc-100"}`;

  return (
    <main className="mx-auto max-w-6xl px-4 pb-16 pt-8 sm:px-6">
      <nav className="mb-5 text-xs text-zinc-500">
        <a href="/catalog" className="transition-colors hover:text-zinc-300">Catalog</a>
        <span className="mx-1.5 text-zinc-700">/</span>
        <span className="text-zinc-300">{brand.name}</span>
      </nav>

      <header className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-indigo-400">Make</p>
            <h1 className="mt-1 text-3xl font-bold tracking-tight text-zinc-50 sm:text-4xl">{brand.name}</h1>
            <p className="mt-2 text-sm tabular-nums text-zinc-400">
              {totalSpots} spot{totalSpots === 1 ? "" : "s"} · {brand.models.length} model{brand.models.length === 1 ? "" : "s"} {totalGens > 0 && <> · {totalGens} generation{totalGens === 1 ? "" : "s"}</>}
            </p>
          </div>
          <div className="flex items-center gap-3">
            {isSuperAdmin && <><RenameBrandButton brandId={brand.id} current={brand.name} /><DeleteBrandButton brandId={brand.id} /></>}
            <a href="/upload" className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-500">↑ Upload a spot</a>
          </div>
        </div>

      </header>

      {/* Models */}
      <section className="mt-8">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-2">
            <a href={`/catalog/${brandSlug}`} className={pill(!sortBySpots)}>A-Z</a>
            <a href={`/catalog/${brandSlug}?sort=spots`} className={pill(sortBySpots)}>Most spotted</a>
          </div>
          {!sortBySpots && groups.length > 3 && (
            <nav aria-label="Jump to letter" className="flex flex-wrap gap-1 font-mono text-xs">
              {groups.map((g) => (
                <a key={g.key} href={`#g-${g.key}`} className="rounded px-1.5 py-0.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100">{g.key}</a>
              ))}
            </nav>
          )}
        </div>

        {groups.map((g) => (
          <div key={g.key || "all"} id={g.key ? `g-${g.key}` : undefined} className="mb-8 scroll-mt-20">
            {g.key && (
              <h2 className="mb-3 flex items-baseline gap-3 border-t border-zinc-800 pt-2 font-mono text-sm font-semibold text-zinc-300">
                {g.key}
                <span className="text-xs font-normal text-zinc-600">{g.models.length} model{g.models.length === 1 ? "" : "s"}</span>
              </h2>
            )}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {g.models.map((m) => {
            const n = countByModel.get(m.name) ?? 0;
            const cover = coverByModel.get(m.name);
            const names = m.generations.map((g) => g.name);
            const span = yearSpan(names);
            return (
              <div key={m.id}
                className={`group relative flex aspect-[4/3] flex-col justify-end overflow-hidden rounded-xl bg-zinc-900 ring-1 ring-zinc-800/80 transition hover:ring-indigo-500/60 ${n === 0 ? "opacity-70 hover:opacity-100" : ""}`}>
                <a href={`/catalog/${brandSlug}/${toSlug(m.name)}`} className="absolute inset-0 z-10" aria-label={`${brand.name} ${m.name}`} />
                {cover ? (
                  <img src={cover} alt="" loading="lazy"
                    className="absolute inset-0 h-full w-full object-cover opacity-80 transition duration-700 group-hover:scale-105 group-hover:opacity-100" />
                ) : (
                  <div className="absolute inset-0 grid place-items-center bg-gradient-to-br from-zinc-800/60 to-zinc-900 font-plate text-5xl text-white/[0.06]" aria-hidden="true">
                    {m.name.slice(0, 3).toUpperCase()}
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent" />

                {isSuperAdmin && (
                  <div className="absolute right-2 top-2 z-20 flex gap-1.5">
                    <RenameModelButton modelId={m.id} current={m.name} />
                    <DeleteModelButton modelId={m.id} />
                  </div>
                )}

                <div className="relative p-3.5">
                  <div className="truncate text-base font-semibold text-white">{m.name}</div>
                  <div className="mt-0.5 text-xs tabular-nums text-white/70">
                    {n > 0 ? `${n} spot${n === 1 ? "" : "s"}` : "no spots yet"}{m.generations.length > 0 && <> · {m.generations.length} gen{m.generations.length === 1 ? "" : "s"}</>}
                    {span && <> · {span}</>}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
          </div>
        ))}
        {isSuperAdmin && <div className="pt-2"><AddModelButton brandId={brand.id} /></div>}
      </section>
    </main>
  );
}
