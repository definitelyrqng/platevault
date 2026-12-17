import { RULE_SECTIONS, RULE_SHORT, type RuleItem } from "./rulesData";

export const metadata = {
  title: "Community Rules - PlateVault",
  description: "Rules and guidelines for the PlateVault community.",
};

const CARDS = [
  { title: "Real photos", href: "#uploads" },
  { title: "Readable plates", href: "#quality" },
  { title: "Place first", href: "#location" },
  { title: "Tag honestly", href: "#details" },
  { title: "Real repeats only", href: "#repeats" },
  { title: "Protect privacy", href: "#privacy" },
  { title: "Be respectful", href: "#conduct" },
  { title: "Report, don't argue", href: "#reports" },
];

/** **bold** in the wording becomes bold text. */
function Rich({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
        part.startsWith("**") ? <strong key={i} className="font-semibold text-zinc-100">{part.slice(2, -2)}</strong> : <span key={i}>{part}</span>
      )}
    </>
  );
}

function Item({ item }: { item: RuleItem }) {
  if (item.k === "rule") {
    return (
      <div>
        <div className="flex gap-3">
          <span className="mt-0.5 w-9 shrink-0 font-mono text-xs text-zinc-600">{item.n}</span>
          <p><Rich text={item.t} /></p>
        </div>
        {item.subs.length > 0 && (
          <ul className="ml-12 mt-2 list-disc space-y-1.5 pl-4 text-zinc-400 marker:text-zinc-700">
            {item.subs.map((s, i) => <li key={i}><Rich text={s} /></li>)}
          </ul>
        )}
      </div>
    );
  }
  if (item.k === "bullet") {
    return (
      <div className="flex gap-3">
        <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-zinc-600" />
        <p><Rich text={item.t} /></p>
      </div>
    );
  }
  return <p className="text-zinc-400"><Rich text={item.t} /></p>;
}

export default function RulesPage() {
  return (
    <main className="mx-auto max-w-4xl px-6 pb-20 pt-10">
      <div className="mb-10">
        <p className="mb-1 text-xs font-semibold uppercase tracking-widest text-indigo-400">PlateVault</p>
        <h1 className="text-3xl font-black text-zinc-50">Community Rules</h1>
        <p className="mt-2 text-sm text-zinc-500">Last updated: December 2026</p>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-zinc-400">
          PlateVault is a free archive of license plates and the vehicles that carry them, built by the people who spotted them.
          These rules explain what you can post, how to post it, and how we keep the place tidy and friendly.
          By creating an account or posting anything, you agree to them.
        </p>
      </div>

      <section aria-label="The short version" className="mb-12">
        <h2 className="mb-3 text-xs font-bold uppercase tracking-widest text-zinc-500">The short version</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {RULE_SHORT.map((text, i) => (
            <a key={i} href={CARDS[i]?.href ?? "#"}
              className="group rounded-2xl border border-zinc-800 bg-zinc-900/40 p-4 transition-colors hover:border-indigo-500/60 hover:bg-zinc-900">
              <div className="flex items-center gap-2.5">
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-indigo-500/10 font-mono text-xs font-bold text-indigo-300 ring-1 ring-indigo-500/20" aria-hidden="true">{String(i + 1).padStart(2, "0")}</span>
                <span className="text-sm font-semibold text-zinc-100">{CARDS[i]?.title}</span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-zinc-400">{text}</p>
            </a>
          ))}
        </div>
      </section>

      <div className="flex items-start gap-12">
        <aside className="sticky top-8 hidden w-56 shrink-0 lg:block">
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-4">
            <div className="mb-3 text-xs font-semibold uppercase tracking-wider text-indigo-400">Contents</div>
            <nav className="space-y-1">
              {RULE_SECTIONS.map((s) => (
                <a key={s.id} href={`#${s.id}`} className="block py-0.5 text-xs text-zinc-400 transition-colors hover:text-indigo-300">
                  {s.num}. {s.title}
                </a>
              ))}
            </nav>
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          {RULE_SECTIONS.map((s) => (
            <section key={s.id} id={s.id} className="mb-12 scroll-mt-8">
              <h2 className="mb-4 border-b border-zinc-800 pb-2 text-lg font-bold text-zinc-100">{s.num}. {s.title}</h2>
              <div className="space-y-3 text-sm leading-relaxed text-zinc-300">
                {s.id === "contact" ? (
                  <p>
                    Questions, reports we cannot handle with the button, removal requests and appeals: use the{" "}
                    <a href="/contact" className="text-indigo-400 underline underline-offset-2 hover:text-indigo-300">contact page</a> or message an administrator.
                    For the legal side, see the{" "}
                    <a href="/legal" className="text-indigo-400 underline underline-offset-2 hover:text-indigo-300">Terms of Service &amp; Privacy Policy</a>.
                  </p>
                ) : (
                  s.items.map((item, i) => <Item key={i} item={item} />)
                )}
              </div>
            </section>
          ))}
        </div>
      </div>
    </main>
  );
}
