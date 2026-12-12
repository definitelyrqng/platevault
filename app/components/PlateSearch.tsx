"use client";
import { useEffect, useRef, useState } from "react";
import { plateLayout } from "@/app/lib/plateLayout";
import { plateImageUrl } from "@/app/components/PlateBadge";

const HEIGHT = 84;

/**
 * The home search: a blank plate (artwork picked at random from the archive) that you type straight into.
 * The plate image is re-rendered by /api/plate as you type; Enter or the button searches.
 */
export default function PlateSearch({ country, plateType }: { country: string; plateType?: string | null }) {
  const [value, setValue] = useState("");
  const shown = value.trim();
  const [src, setSrc] = useState(() => plateImageUrl(country, "", HEIGHT, plateType));
  const inputRef = useRef<HTMLInputElement>(null);

  // swap the image only once the new one has loaded, so the plate does not flash while typing
  useEffect(() => {
    const url = plateImageUrl(country, shown, HEIGHT, plateType);
    const t = setTimeout(() => {
      const img = new Image();
      img.onload = () => setSrc(url);
      img.src = url;
    }, 90);
    return () => clearTimeout(t);
  }, [country, shown, plateType]);

  const { width } = plateLayout(country, shown, HEIGHT, plateType);

  function submit(e: React.FormEvent) {
    if (!value.trim()) { e.preventDefault(); inputRef.current?.focus(); }
  }

  return (
    <form action="/search" method="GET" role="search" onSubmit={submit} className="mt-7 max-w-xl">
      <div className="flex items-center gap-3">
        <label className="relative block max-w-full cursor-text rounded-md transition-shadow focus-within:ring-2 focus-within:ring-indigo-500 focus-within:ring-offset-2 focus-within:ring-offset-zinc-950"
          style={{ width }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt="" width={width} height={HEIGHT} draggable={false}
            className="block h-auto max-w-full select-none drop-shadow-[0_6px_14px_rgba(0,0,0,0.45)]" style={{ aspectRatio: `${width} / ${HEIGHT}` }} />
          <input
            ref={inputRef}
            name="q"
            value={value}
            maxLength={12}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            placeholder="Type a plate"
            aria-label="Type a license plate to search"
            onChange={(e) => setValue(e.target.value.toUpperCase().replace(/[^A-Z0-9ÄÖÜ\- ]/g, ""))}
            className="plate-input absolute inset-0 h-full w-full bg-transparent px-[20%] text-center font-mono text-3xl text-transparent caret-black outline-none placeholder:text-black/30"
          />
        </label>
        <button type="submit" className="h-12 shrink-0 rounded-md bg-indigo-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-indigo-500">Search</button>
      </div>
          </form>
  );
}
