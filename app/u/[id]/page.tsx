import { notFound } from "next/navigation";
import { cookies } from "next/headers";
import { prisma } from "@/app/lib/prisma";
import UserAdminPanel from "./UserAdminPanel";
import Flag from "@/app/components/Flag";
import { getCountryMeta } from "@/app/lib/countries";
import FollowButton from "@/app/components/FollowButton";
import SpotCard, { PhotoPill } from "@/app/components/SpotCard";
import { countVehicles, countVehiclesBy } from "@/app/lib/vehicles";
import { roleLabel } from "@/app/lib/roles";


export const dynamic = "force-dynamic";

function fmtMonthYear(d: Date) {
  return d.toLocaleString(undefined, { month: "long", year: "numeric" });
}

function relativeDays(d: Date) {
  const ms = Date.now() - d.getTime();
  const days = Math.max(0, Math.floor(ms / 86_400_000));
  if (days === 0) return "today";
  if (days === 1) return "1 day ago";
  if (days < 30) return `${days} days ago`;
  const months = Math.floor(days / 30);
  if (months === 1) return "1 month ago";
  if (months < 12) return `${months} months ago`;
  return `${Math.floor(months / 12)} years ago`;
}

function roleBadge(role: string) {
  const styles: Record<string, string> = {
    SUPERADMIN: "badge-rgb",
    ADMIN:      "text-amber-400 border-amber-800 bg-amber-950/40",
    MOD:        "text-blue-400 border-blue-800 bg-blue-950/40",
  };
  return { label: styles[role] ? roleLabel(role) : "", cls: styles[role] ?? "" };   // plain members get no badge
}

async function getCurrentUser(): Promise<{ id: string; role: string } | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get("pv_session")?.value;
  if (!token) return null;
  const session = await prisma.session.findUnique({
    where: { token },
    select: { expiresAt: true, user: { select: { id: true, role: true } } },
  });
  if (!session || session.expiresAt < new Date()) return null;
  return session.user;
}

const PER_PAGE = 12;

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId < 1) return {};
  const user = await prisma.user.findUnique({
    where: { numericId },
    select: { username: true, bio: true, avatarUrl: true, _count: { select: { uploads: true } } },
  });
  if (!user) return {};
  const title = `@${user.username} on PlateVault`;
  const desc = user.bio ?? `${user.username} has spotted ${user._count.uploads} plate${user._count.uploads !== 1 ? "s" : ""} on PlateVault.`;
  return {
    title: `@${user.username}`,
    description: desc,
    alternates: { canonical: `/u/${numericId}` },
    openGraph: { title, description: desc, images: user.avatarUrl ? [{ url: user.avatarUrl }] : [] },
    twitter: { card: "summary", title, description: desc, images: user.avatarUrl ? [user.avatarUrl] : [] },
  };
}

const ICON_PATHS: Record<string, string> = {
  camera: "M4 8h3l1.5-2h7L17 8h3v11H4zM12 17a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z",
  layers: "M12 3l9 5-9 5-9-5zM3 13l9 5 9-5M3 17.5l9 5 9-5",
  globe: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18",
  compass: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM15.5 8.5l-2 5-5 2 2-5z",
  vote: "M5 4h14v16H5zM9 12l2 2 4-4",
  heart: "M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z",
  star: "M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z",
};
function AchievementIcon({ name }: { name: string }) {
  const d = ICON_PATHS[name];
  if (!d) return <>{name}</>;   // "100" / "500": shown as text
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;
}

export default async function UserProfilePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const page = Math.max(1, parseInt(sp.page ?? "1") || 1);
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId < 0) return notFound();

  const sessionUser = await getCurrentUser();
  const sessionUserId = sessionUser?.id ?? null;
  const viewerRole = sessionUser?.role ?? "USER";
  const viewerIsMod = ["SUPERADMIN", "ADMIN", "MOD"].includes(viewerRole);

  const user = await prisma.user.findUnique({
    where: { numericId },
    select: {
      id: true,
      numericId: true,
      username: true,
      role: true,
      bio: true,
      avatarUrl: true,
      bannerUrl: true,
      createdAt: true,
      bannedAt: true,
      banExpiresAt: true,
      banReason: true,
      currentStreak: true,
      longestStreak: true,
      pinnedSpotIds: true,
      uploads: {
        select: {
          id: true,
          numericId: true,
          country: true,
          plateText: true,
          plateType: true,
          imageUrl: true,
          brand: true,
          model: true,
          _count: { select: { likes: true, comments: true } },
        },
        where: { deletedAt: null, ...(viewerIsMod ? {} : { hidden: false }) },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * PER_PAGE,
        take: PER_PAGE,
      },
      _count: {
        select: {
          uploads: { where: { deletedAt: null, ...(viewerIsMod ? {} : { hidden: false }) } },
        },
      },
    },
  });

  if (!user) return notFound();

  const totalPages = Math.ceil(user._count.uploads / PER_PAGE);

  // Fetch pinned spots (ordered by pinnedSpotIds order)
  const pinnedSpots = user.pinnedSpotIds.length > 0
    ? await prisma.upload.findMany({
        where: { id: { in: user.pinnedSpotIds }, deletedAt: null, ...(viewerIsMod ? {} : { hidden: false }) },
        select: { id: true, numericId: true, plateText: true, plateType: true, imageUrl: true, country: true, brand: true, model: true, _count: { select: { likes: true, comments: true } } },
      })
    : [];
  // Re-order to match pinnedSpotIds order
  const pinnedOrdered = user.pinnedSpotIds.map(id => pinnedSpots.find(s => s.id === id)).filter(Boolean) as typeof pinnedSpots;

  const [likesAgg, allUploadsForStats, pollVoteCount] = await Promise.all([
    prisma.like.aggregate({
      where: { upload: { user: { numericId }, deletedAt: null } },
      _count: { _all: true },
    }),
    // For achievements + country completion, fetch lightweight data for ALL uploads
    prisma.upload.findMany({
      where: { userId: user.id, deletedAt: null, hidden: false },
      select: { id: true, country: true, plateText: true, tags: true, imageUrl: true },
      orderBy: { createdAt: "desc" },
    }),
    prisma.pollVote.count({ where: { userId: user.id } }),
  ]);

  // ─── Achievements (computed, no extra tables) ──────────────────────────────
  const totalSpots = allUploadsForStats.length;
  const countriesSpotted = new Set(allUploadsForStats.map((u) => u.country)).size;

  const likes = likesAgg._count._all;
  type Achievement = { icon: string; label: string; desc: string; have: number; goal: number };
  const ACHIEVEMENTS: Achievement[] = [
    { icon: "camera", label: "First Spot",     desc: "Upload your first plate",       have: totalSpots,       goal: 1 },
    { icon: "layers", label: "Ten Spots",      desc: "Upload 10 plates",              have: totalSpots,       goal: 10 },
    { icon: "100", label: "Century",        desc: "Upload 100 plates",             have: totalSpots,       goal: 100 },
    { icon: "500", label: "Half Thousand",  desc: "Upload 500 plates",             have: totalSpots,       goal: 500 },
    { icon: "globe", label: "Globe Trotter",  desc: "Spot plates from 3 countries",  have: countriesSpotted, goal: 3 },
    { icon: "compass", label: "World Explorer", desc: "Spot plates from 10 countries", have: countriesSpotted, goal: 10 },
    { icon: "vote", label: "Voter",          desc: "Cast your first poll vote",     have: pollVoteCount,    goal: 1 },
    { icon: "heart", label: "Crowd Pleaser",  desc: "Receive 50 likes",              have: likes,            goal: 50 },
    { icon: "star", label: "Fan Favourite",  desc: "Receive 500 likes",             have: likes,            goal: 500 },
  ];
  const earnedCount = ACHIEVEMENTS.filter((x) => x.have >= x.goal).length;

  // vehicles, not photos: a plate spotted twice counts once
  const plateCount = countVehicles(allUploadsForStats);
  const byCountry = [...countVehiclesBy(allUploadsForStats, (u) => u.country)].sort((x, y) => y[1] - x[1]);
  const topCountryCount = byCountry[0]?.[1] ?? 1;
  const mosaic = allUploadsForStats.slice(0, 5);

  // ─── Country completion ────────────────────────────────────────────────────
  // Total countries that have at least one spot in the archive
  const archiveCountries = await prisma.upload.groupBy({
    by: ["country"],
    where: { deletedAt: null, hidden: false },
  });
  const totalArchiveCountries = archiveCountries.length;
  const completionPct = totalArchiveCountries > 0
    ? Math.round((countriesSpotted / totalArchiveCountries) * 100)
    : 0;

  const isOwnProfile = sessionUserId === user.id;
  const isAdmin = viewerRole === "SUPERADMIN" || viewerRole === "ADMIN";
  const canAdminTarget = isAdmin && !isOwnProfile && user.role !== "SUPERADMIN";

  // Ban is active if bannedAt is set AND (no expiry OR expiry is in the future)
  const isBanned = !!user.bannedAt && (!user.banExpiresAt || user.banExpiresAt > new Date());

  const initials = user.username.slice(0, 2).toUpperCase();
  const memberSince = fmtMonthYear(user.createdAt);
  const badge = roleBadge(user.role);

  const actionCls = "rounded-xl border border-zinc-700 bg-zinc-900/80 px-4 py-2 text-sm font-medium text-zinc-200 backdrop-blur transition-colors hover:border-indigo-500 hover:text-white";
  const panel = "rounded-2xl border border-zinc-800/70 bg-zinc-900/30 p-5";
  const panelTitle = "text-xs font-bold uppercase tracking-widest text-zinc-500";
  const stats = [
    { label: "Spots", value: user._count.uploads, hint: "photos uploaded", hot: false },
    { label: "Plates", value: plateCount, hint: "each counted once", hot: false },
    { label: "Countries", value: countriesSpotted, hint: `of ${totalArchiveCountries} spotted here`, hot: false },
    { label: "Likes", value: likes, hint: "from the community", hot: false },
    { label: "Streak", value: user.currentStreak, hint: `best ${user.longestStreak} day${user.longestStreak !== 1 ? "s" : ""}`, hot: user.currentStreak > 0 },
  ];

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      {/* ─── Header ───────────────────────────────────────────────────────── */}
      <section className="overflow-hidden rounded-3xl border border-zinc-800/70 bg-zinc-900/40">
        <div className="relative h-44 overflow-hidden bg-zinc-900 sm:h-64">
          {user.bannerUrl ? (
            <img src={user.bannerUrl} alt="" className="h-full w-full object-cover" />
          ) : mosaic.length > 0 ? (
            // no banner yet: the member's own latest photos make one
            <div className="flex h-full w-full">
              {mosaic.map((u, i) => (
                <img key={u.id} src={u.imageUrl} alt="" className={`h-full min-w-0 flex-1 object-cover opacity-60 ${i > 2 ? "hidden sm:block" : ""}`} />
              ))}
            </div>
          ) : (
            <div className="h-full w-full bg-[radial-gradient(ellipse_80%_100%_at_20%_40%,rgba(16,185,129,0.22),transparent)]" />
          )}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/30 to-transparent" />
        </div>

        <div className="relative px-5 pb-6 sm:px-8">
          <div className="-mt-16 flex flex-col items-center gap-4 text-center md:flex-row md:items-end md:text-left">
            {user.avatarUrl ? (
              <img src={user.avatarUrl} alt={user.username} className="h-32 w-32 shrink-0 rounded-full object-cover shadow-2xl ring-4 ring-zinc-950" />
            ) : (
              <div className="grid h-32 w-32 shrink-0 place-items-center rounded-full bg-gradient-to-br from-indigo-700 to-zinc-900 shadow-2xl ring-4 ring-zinc-950">
                <span className="text-4xl font-black text-zinc-50">{initials}</span>
              </div>
            )}

            <div className="min-w-0 flex-1 md:pb-1">
              <div className="flex flex-wrap items-center justify-center gap-2.5 md:justify-start">
                <h1 className="break-all text-3xl font-black tracking-tight text-zinc-50 sm:text-4xl">@{user.username}</h1>
                {badge.label && <span className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${badge.cls}`}><span>{badge.label}</span></span>}
              </div>
              <p className="mt-1.5 text-sm text-zinc-400">
                Member #{user.numericId} · <span title={`Joined ${relativeDays(user.createdAt)}`}>Spotting since {memberSince}</span>
              </p>
            </div>

            <div className="flex shrink-0 flex-wrap items-center justify-center gap-2 md:pb-1">
              {isOwnProfile ? (
                <>
                  <a href="/settings/profile" className={actionCls}>Edit profile</a>
                  <a href="/stats" className={actionCls}>My stats</a>
                </>
              ) : (
                <>
                  <FollowButton targetNumericId={user.numericId} />
                  {sessionUserId && <a href={`/messages?with=${user.numericId}`} className={actionCls}>Message</a>}
                </>
              )}
            </div>
          </div>

          {user.bio ? (
            <p className="mx-auto mt-5 max-w-2xl whitespace-pre-line text-center text-sm leading-relaxed text-zinc-300 md:mx-0 md:text-left">{user.bio}</p>
          ) : isOwnProfile ? (
            <a href="/settings/profile" className="mt-5 block text-center text-sm text-indigo-300 hover:text-indigo-200 md:text-left">+ Add a bio to your profile</a>
          ) : null}

          {/* Ban notice - shown to the banned user themselves */}
          {isOwnProfile && isBanned && (
            <div className="mt-5 rounded-2xl border border-red-800 bg-red-950/30 px-5 py-4 max-w-2xl">
              <p className="text-sm font-semibold text-red-300">
                Your account is {user.banExpiresAt ? `temporarily restricted until ${new Date(user.banExpiresAt).toLocaleDateString("en-GB")}` : "permanently restricted"}.
              </p>
              {user.banReason && <p className="mt-1 text-xs text-red-400">Reason: {user.banReason}</p>}
            </div>
          )}

          {/* Mod-visible ban notice on other users' profiles */}
          {!isOwnProfile && isAdmin && isBanned && (
            <div className="mt-5 rounded-xl border border-red-900/40 bg-red-950/20 px-4 py-2 max-w-2xl">
              <p className="text-xs text-red-400">
                Banned{user.banExpiresAt ? ` until ${new Date(user.banExpiresAt).toLocaleDateString("en-GB")}` : " permanently"}
                {user.banReason ? ` - ${user.banReason}` : ""}
              </p>
            </div>
          )}

          {/* Admin panel for this user */}
          {canAdminTarget && (
            <UserAdminPanel
              targetId={user.id}
              targetUsername={user.username}
              targetRole={user.role}
              isBanned={isBanned}
              banExpiresAt={user.banExpiresAt?.toISOString() ?? null}
              currentBanReason={user.banReason}
              bannedAt={user.bannedAt?.toISOString() ?? null}
              actorRole={viewerRole}
            />
          )}

          <dl className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-zinc-800/70 bg-zinc-800/70 sm:grid-cols-5">
            {stats.map((x, i) => (
              <div key={x.label} className={`bg-zinc-950 px-4 py-3.5 text-center ${i === stats.length - 1 ? "col-span-2 sm:col-span-1" : ""}`}>
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">{x.label}</dt>
                <dd className={`mt-1 text-2xl font-bold tabular-nums ${x.hot ? "text-amber-400" : "text-zinc-50"}`}>{x.hot && ""}{x.value.toLocaleString()}</dd>
                <dd className="truncate text-xs text-zinc-600">{x.hint}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <div className="mt-8 grid gap-8 lg:grid-cols-[280px_minmax(0,1fr)]">
        {/* ─── Side column (below the spots on small screens) ─────────────── */}
        <aside className="order-2 space-y-4 lg:order-1">
          <section className={panel}>
            <div className="flex items-center justify-between">
              <h2 className={panelTitle}>Countries</h2>
              <span className="text-xs tabular-nums text-zinc-500">{completionPct}% of all</span>
            </div>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-zinc-800">
              <div className="h-full rounded-full bg-gradient-to-r from-indigo-600 to-indigo-400" style={{ width: `${completionPct}%` }} />
            </div>
            {byCountry.length === 0 ? (
              <p className="mt-3 text-sm text-zinc-500">No countries yet.</p>
            ) : (
              <ul className="mt-3 space-y-1">
                {byCountry.map(([country, n]) => {
                  const meta = getCountryMeta(country);
                  return (
                    <li key={country}>
                      <a href={`/c/${country}`} className="relative flex items-center gap-2.5 overflow-hidden rounded-lg px-2 py-1.5 text-sm transition-colors hover:bg-zinc-800/50">
                        <span className="absolute inset-y-0 left-0 rounded-lg bg-indigo-500/10" style={{ width: `${(n / topCountryCount) * 100}%` }} />
                        <span className="relative leading-none"><Flag iso={meta.iso} size="sm" /></span>
                        <span className="relative min-w-0 flex-1 truncate text-zinc-200">{meta.name}</span>
                        <span className="relative text-xs tabular-nums text-zinc-400">{n.toLocaleString()}</span>
                      </a>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className={panel}>
            <div className="flex items-center justify-between">
              <h2 className={panelTitle}>Achievements</h2>
              <span className="text-xs tabular-nums text-zinc-500">{earnedCount}/{ACHIEVEMENTS.length}</span>
            </div>
            <ul className="mt-3 space-y-2.5">
              {ACHIEVEMENTS.map((x) => {
                const earned = x.have >= x.goal;
                return (
                  <li key={x.label} className="flex items-center gap-3">
                    <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-lg border font-mono text-xs font-bold tabular-nums ${earned ? "border-indigo-700/60 bg-indigo-950/40 text-indigo-300" : "border-zinc-800 bg-zinc-950/50 text-zinc-400 opacity-50 grayscale"}`}><AchievementIcon name={x.icon} /></span>
                    <div className="min-w-0 flex-1">
                      <p className={`truncate text-sm font-medium ${earned ? "text-zinc-100" : "text-zinc-400"}`}>{x.label}</p>
                      <p className="truncate text-xs text-zinc-600">{x.desc}</p>
                      {!earned && (
                        <div className="mt-1 h-1 overflow-hidden rounded-full bg-zinc-800">
                          <div className="h-full rounded-full bg-indigo-500/70" style={{ width: `${Math.min(100, (x.have / x.goal) * 100)}%` }} />
                        </div>
                      )}
                    </div>
                    <span className={`shrink-0 text-xs tabular-nums ${earned ? "text-indigo-300" : "text-zinc-600"}`}>{earned ? "✓" : `${x.have}/${x.goal}`}</span>
                  </li>
                );
              })}
            </ul>
          </section>
        </aside>

        {/* ─── Spots ──────────────────────────────────────────────────────── */}
        <div id="spots" className="order-1 min-w-0 scroll-mt-20 lg:order-2">
          {pinnedOrdered.length > 0 && page === 1 && (
            <section className="mb-8 rounded-2xl border border-amber-900/40 bg-amber-950/10 p-4 sm:p-5">
              <h2 className="mb-4 text-xs font-bold uppercase tracking-widest text-amber-400">★ Pinned</h2>
              <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3">
                {pinnedOrdered.map((u) => <SpotCard key={u.id} spot={u} badge={<PhotoPill tone="rare">★</PhotoPill>} />)}
              </div>
            </section>
          )}

          <div className="mb-4 flex items-center justify-between gap-4 border-b border-zinc-800/60 pb-3">
            <h2 className="text-lg font-bold text-zinc-50">Latest spots</h2>
            <span className="text-xs text-zinc-500">{user._count.uploads.toLocaleString()} total</span>
          </div>
          {user.uploads.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-zinc-800 px-6 py-14 text-center">
              <p className="text-sm font-medium text-zinc-200">No spots yet</p>
              <p className="mt-1 text-xs text-zinc-500">When @{user.username} uploads their first plate, it will appear here.</p>
              {isOwnProfile && <a href="/upload" className="mt-4 inline-block rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500">Upload a plate</a>}
            </div>
          ) : (
            <>
          <div className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3">
            {user.uploads.map((u) => <SpotCard key={u.id} spot={u} />)}
          </div>

          {totalPages > 1 && (
            <div className="mt-8 flex items-center justify-center gap-3">
              {page > 1 ? (
                <a href={`?page=${page - 1}#spots`} className="rounded-xl border border-zinc-800 bg-zinc-900/60 px-4 py-2 text-sm text-zinc-400 hover:border-indigo-800/60 hover:bg-indigo-950/20 hover:text-indigo-300 transition-colors">
                  ← Previous
                </a>
              ) : (
                <span className="rounded-xl border border-zinc-800/40 px-4 py-2 text-sm text-zinc-700 cursor-default">← Previous</span>
              )}

              <span className="text-xs text-zinc-500 tabular-nums">
                Page {page} of {totalPages}
              </span>

              {page < totalPages ? (
                <a href={`?page=${page + 1}#spots`} className="rounded-xl border border-zinc-800 bg-zinc-900/60 px-4 py-2 text-sm text-zinc-400 hover:border-indigo-800/60 hover:bg-indigo-950/20 hover:text-indigo-300 transition-colors">
                  Next →
                </a>
              ) : (
                <span className="rounded-xl border border-zinc-800/40 px-4 py-2 text-sm text-zinc-700 cursor-default">Next →</span>
              )}
            </div>
          )}
            </>
          )}
        </div>
      </div>
    </main>
  );
}
