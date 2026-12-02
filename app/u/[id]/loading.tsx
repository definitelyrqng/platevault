import { Bone } from "@/app/components/Bone";

export default function ProfileLoading() {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      <section className="overflow-hidden rounded-3xl border border-zinc-800/70 bg-zinc-900/40">
        <Bone className="h-44 w-full rounded-none sm:h-64" />
        <div className="px-5 pb-6 sm:px-8">
          <div className="-mt-16 flex flex-col items-center gap-4 md:flex-row md:items-end">
            <Bone className="h-32 w-32 rounded-full" />
            <div className="space-y-2 pb-1"><Bone className="h-9 w-48" /><Bone className="h-4 w-64" /></div>
          </div>
          <Bone className="mt-6 h-24 w-full rounded-2xl" />
        </div>
      </section>
      <div className="mt-8 grid gap-8 lg:grid-cols-[280px_minmax(0,1fr)]">
        <Bone className="order-2 h-72 rounded-2xl lg:order-1" />
        <div className="order-1 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:order-2">
          {[0, 1, 2, 3, 4, 5].map((i) => <Bone key={i} className="aspect-[4/3] rounded-xl" />)}
        </div>
      </div>
    </main>
  );
}
