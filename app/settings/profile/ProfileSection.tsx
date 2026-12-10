"use client";

import { useState } from "react";
import ImagePicker from "./ImagePicker";
import { BUTTON, Card, INPUT, Notice, type Result } from "./ui";

export type Me = {
  numericId: number;
  username: string;
  role: string;
  bio: string | null;
  avatarUrl: string | null;
  bannerUrl: string | null;
};

export default function ProfileSection({ me, onChange }: { me: Me; onChange: (patch: Partial<Me>) => void }) {
  const [bio, setBio] = useState(me.bio ?? "");
  const [saving, setSaving] = useState(false);
  const [pictureResult, setPictureResult] = useState<Result>(null);
  const [bioResult, setBioResult] = useState<Result>(null);
  const changed = bio.trim() !== (me.bio ?? "");

  async function saveBio(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setBioResult(null);
    try {
      const res = await fetch("/api/users/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bio }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not save your bio.");
      onChange({ bio: bio.trim() });
      setBio(bio.trim());
      setBioResult({ ok: true, text: "Bio saved." });
    } catch (err) {
      setBioResult({ ok: false, text: err instanceof Error ? err.message : "Something went wrong." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <Card title="Pictures" description="This is how your profile looks. Click the banner or your photo to change it.">
        <Notice result={pictureResult} />
        <div className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950">
          <ImagePicker
            kind="bannerUploader"
            label="Banner"
            currentUrl={me.bannerUrl}
            aspectRatio={3}
            className="aspect-[3/1] w-full"
            placeholder={
              <span className="flex h-full w-full items-center justify-center bg-gradient-to-br from-indigo-900/50 to-zinc-900 text-sm text-zinc-400">
                Add a banner
              </span>
            }
            onSaved={(url) => onChange({ bannerUrl: url })}
            onResult={setPictureResult}
          />
          <div className="px-4 pb-4 sm:px-5">
            <div className="relative z-10 -mt-10 flex items-end gap-3">
              <ImagePicker
                kind="avatarUploader"
                label="Profile picture"
                currentUrl={me.avatarUrl}
                aspectRatio={1}
                className="h-20 w-20 shrink-0 rounded-full ring-4 ring-zinc-950 sm:h-24 sm:w-24"
                placeholder={
                  <span className="grid h-full w-full place-items-center bg-gradient-to-br from-indigo-500 to-indigo-800 text-2xl font-bold uppercase text-white">
                    {me.username.slice(0, 2)}
                  </span>
                }
                onSaved={(url) => onChange({ avatarUrl: url })}
                onResult={setPictureResult}
              />
              <div className="min-w-0 pb-1">
                <div className="truncate text-lg font-bold text-zinc-100">@{me.username}</div>
              </div>
            </div>
            <p className="mt-3 whitespace-pre-line break-words text-sm text-zinc-400">
              {bio.trim() || <span className="text-zinc-600">No bio yet.</span>}
            </p>
          </div>
        </div>
        <p className="mt-2 text-xs text-zinc-600">JPG, PNG or WebP. Pictures save as soon as you confirm the crop.</p>
      </Card>

      <form onSubmit={saveBio}>
        <Card
          title="Bio"
          description="A line or two about you and what you like to spot."
          footer={
            <>
              <span className={`text-xs ${bio.length > 260 ? "text-amber-500" : "text-zinc-500"}`}>{bio.length}/280</span>
              <button type="submit" disabled={saving || !changed} className={BUTTON}>{saving ? "Saving…" : "Save bio"}</button>
            </>
          }
        >
          <Notice result={bioResult} />
          <textarea
            aria-label="Bio"
            value={bio}
            onChange={(e) => { setBio(e.target.value); setBioResult(null); }}
            maxLength={280}
            rows={3}
            placeholder="Tell the community a bit about yourself…"
            className={`${INPUT} resize-none`}
          />
        </Card>
      </form>
    </div>
  );
}
