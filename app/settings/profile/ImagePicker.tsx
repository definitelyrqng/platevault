"use client";

import { useEffect, useRef, useState } from "react";
import { generateReactHelpers } from "@uploadthing/react";
import type { OurFileRouter } from "@/app/lib/uploadthing";
import ImageCropModal from "@/app/components/ImageCropModal";
import type { Result } from "./ui";

const { useUploadThing } = generateReactHelpers<OurFileRouter>();

const ACCEPT = "image/jpeg,image/png,image/webp";
const MAX_PICK_MB = 25; // raw file limit before cropping (the cropped result is small)

/** The banner or avatar itself: click it, crop, and it uploads straight away. */
export default function ImagePicker({ kind, label, currentUrl, aspectRatio, className, placeholder, onSaved, onResult }: {
  kind: "avatarUploader" | "bannerUploader";
  label: string;
  currentUrl: string | null;
  aspectRatio: number;
  className: string;
  placeholder: React.ReactNode;
  onSaved: (url: string) => void;
  onResult: (result: Result) => void;
}) {
  const [preview, setPreview] = useState<string | null>(currentUrl);
  const [rawFile, setRawFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const uploadError = useRef("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => { setPreview(currentUrl); }, [currentUrl]);

  const { startUpload } = useUploadThing(kind, {
    onUploadProgress: (p) => setProgress(p),
    onUploadError: (e) => { uploadError.current = e.message; },
  });

  const fail = (text: string) => onResult({ ok: false, text });

  function pick(f: File) {
    onResult(null);
    if (!ACCEPT.split(",").includes(f.type)) return fail("Please choose a JPG, PNG or WebP image.");
    if (f.size > MAX_PICK_MB * 1024 * 1024) return fail(`That image is over ${MAX_PICK_MB} MB - please pick a smaller one.`);
    setRawFile(f);
  }

  async function upload(file: File) {
    const previous = preview;
    const local = URL.createObjectURL(file);
    uploadError.current = "";
    setPreview(local);
    setBusy(true);
    setProgress(0);
    try {
      const res = await startUpload([file]);
      // startUpload resolves to undefined on failure (onUploadError has the reason)
      const url = res?.[0]?.serverData?.url ?? res?.[0]?.ufsUrl;
      if (!url) throw new Error("");
      // save it ourselves too: the server callback from UploadThing can be blocked before it reaches us
      const saved = await fetch("/api/users/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(kind === "avatarUploader" ? { avatarUrl: url } : { bannerUrl: url }),
      });
      if (!saved.ok) throw new Error("");
      onSaved(url);
      onResult({ ok: true, text: `${label} saved.` });
    } catch {
      setPreview(previous);
      fail(uploadError.current || "Upload failed - please try again.");
    } finally {
      setBusy(false);
      URL.revokeObjectURL(local);
    }
  }

  return (
    <>
      <button
        type="button"
        disabled={busy}
        onClick={() => inputRef.current?.click()}
        aria-label={`Change ${label.toLowerCase()}`}
        className={`group relative block overflow-hidden disabled:cursor-wait ${className}`}
      >
        {preview ? <img src={preview} alt="" className="h-full w-full object-cover" /> : placeholder}

        {!busy && (
          <span className="absolute inset-0 flex items-center justify-center bg-black/55 text-xs font-semibold text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
            Change {kind === "avatarUploader" ? "photo" : "banner"}
          </span>
        )}
        {busy && (
          <span className="absolute inset-0 flex items-center justify-center bg-black/60 text-sm font-semibold text-white">
            {progress}%
          </span>
        )}
      </button>

      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT}
        className="sr-only"
        onChange={(e) => { const f = e.target.files?.[0]; if (f) pick(f); e.target.value = ""; }}
      />

      {rawFile && (
        <ImageCropModal
          file={rawFile}
          aspectRatio={aspectRatio}
          label={label}
          onConfirm={(cropped: File) => { setRawFile(null); void upload(cropped); }}
          onCancel={() => setRawFile(null)}
          onError={(msg) => { setRawFile(null); fail(msg); }}
        />
      )}
    </>
  );
}
