"use client";

import { roleLabel } from "@/app/lib/roles";
import { useState } from "react";
import { useRouter } from "next/navigation";

type Props = {
  targetId: string;       // DB id (cuid)
  targetUsername: string;
  targetRole: string;
  isBanned: boolean;
  banExpiresAt: string | null;
  /** Why the user is currently banned (shown to admins). */
  currentBanReason?: string | null;
  /** When the current ban started. */
  bannedAt?: string | null;
  actorRole: string;
  /** Start expanded (used inside the admin hub, where it sits in its own row). */
  defaultOpen?: boolean;
};

const ROLE_OPTIONS = [
  { value: "USER",  label: roleLabel("USER") },
  { value: "MOD",   label: roleLabel("MOD") },
  { value: "ADMIN", label: roleLabel("ADMIN") },
];

export default function UserAdminPanel({
  targetId,
  targetUsername,
  targetRole,
  isBanned,
  banExpiresAt,
  currentBanReason,
  bannedAt,
  actorRole,
  defaultOpen = false,
}: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(defaultOpen);

  // Ban state
  const [banMode, setBanMode] = useState<"tban" | "pban" | null>(null);
  const [banReason, setBanReason] = useState("");
  const [banDays, setBanDays] = useState("7");
  const [banning, setBanning] = useState(false);
  const [unbanning, setUnbanning] = useState(false);

  // Role state
  const [selectedRole, setSelectedRole] = useState(targetRole);
  const [savingRole, setSavingRole] = useState(false);

  // Username state
  const [newName, setNewName] = useState(targetUsername);
  const [oldName, setOldName] = useState("");
  const [renameReason, setRenameReason] = useState("");
  const [renaming, setRenaming] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  function clearMessages() { setError(""); setSuccess(""); }

  async function handleBan() {
    setBanning(true); clearMessages();
    try {
      const body: Record<string, unknown> = { reason: banReason || null };
      if (banMode === "tban") body.days = Number(banDays);

      const res = await fetch(`/api/admin/users/${targetId}/ban`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error ?? "Failed."); return; }
      setSuccess(banMode === "tban" ? `@${targetUsername} temp-banned for ${banDays} days.` : `@${targetUsername} permanently banned.`);
      setBanMode(null); setBanReason("");
      router.refresh();
    } finally { setBanning(false); }
  }

  async function handleUnban() {
    setUnbanning(true); clearMessages();
    try {
      const res = await fetch(`/api/admin/users/${targetId}/ban`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) { setError(data.error ?? "Failed."); return; }
      setSuccess(`@${targetUsername} has been unbanned.`);
      router.refresh();
    } finally { setUnbanning(false); }
  }

  async function handleRoleChange() {
    if (selectedRole === targetRole) return;
    setSavingRole(true); clearMessages();
    try {
      const res = await fetch(`/api/admin/users/${targetId}/role`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: selectedRole }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error ?? "Failed."); setSelectedRole(targetRole); return; }
      setSuccess(`Role updated to ${roleLabel(selectedRole)}.`);
      router.refresh();
    } finally { setSavingRole(false); }
  }

  const noticeOnly = newName.trim() === targetUsername;

  async function handleRename() {
    setRenaming(true); clearMessages();
    try {
      const res = await fetch(`/api/admin/users/${targetId}/rename`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: newName.trim(), oldUsername: oldName.trim(), reason: renameReason }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error ?? "Failed."); return; }
      const done = data.changed ? `Renamed to @${newName.trim()}.` : "Notice sent.";
      if (data.emailed) setSuccess(`${done} Email sent.`);
      else setError(`${done} The email could NOT be sent.`);
      setOldName(""); setRenameReason("");
      router.refresh();
    } finally { setRenaming(false); }
  }

  const canSetAdmin = actorRole === "SUPERADMIN";
  const roleOptions = canSetAdmin ? ROLE_OPTIONS : ROLE_OPTIONS.filter((r) => r.value !== "ADMIN");

  return (
    <div className="rounded-2xl border border-amber-900/40 bg-amber-950/10 p-4 mt-4">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between text-xs font-semibold uppercase tracking-wider text-amber-400"
      >
        <span>Manage member</span>
        <span>{open ? "▲" : "▼"}</span>
      </button>

      {open && (
        <div className="mt-4 space-y-5">

          {/* Role */}
          <div>
            <div className="text-xs text-zinc-500 mb-2 uppercase tracking-wider">Role</div>
            <div className="flex gap-2">
              <select
                value={selectedRole}
                onChange={(e) => setSelectedRole(e.target.value)}
                className="flex-1 rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-zinc-600"
              >
                {roleOptions.map((r) => (
                  <option key={r.value} value={r.value}>{r.label}</option>
                ))}
              </select>
              <button
                onClick={handleRoleChange}
                disabled={savingRole || selectedRole === targetRole}
                className="rounded-xl bg-zinc-100 px-4 py-2 text-xs font-medium text-zinc-950 hover:bg-white disabled:opacity-40"
              >
                {savingRole ? "Saving…" : "Apply"}
              </button>
            </div>
          </div>

          {/* Username */}
          <div className="space-y-2">
            <div className="text-xs text-zinc-500 uppercase tracking-wider">Username</div>
            <input value={newName} onChange={(e) => setNewName(e.target.value)} maxLength={20} aria-label="New username"
              className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-zinc-600" />
            {noticeOnly && (
              <input value={oldName} onChange={(e) => setOldName(e.target.value)} maxLength={40} placeholder="Already changed it in the database? Old username"
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-zinc-600" />
            )}
            <input value={renameReason} onChange={(e) => setRenameReason(e.target.value)} maxLength={300} placeholder="Reason (optional, included in the email)"
              className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-zinc-600" />
            <button onClick={handleRename} disabled={renaming || !newName.trim() || (noticeOnly && !oldName.trim())}
              className="w-full rounded-xl bg-zinc-100 px-4 py-2 text-xs font-medium text-zinc-950 hover:bg-white disabled:opacity-40">
              {renaming ? "Sending…" : noticeOnly ? "Send the email only" : "Rename and email them"}
            </button>
          </div>

          {/* Ban */}
          <div>
            <div className="text-xs text-zinc-500 mb-2 uppercase tracking-wider">Ban</div>

            {isBanned ? (
              <div className="space-y-2">
                <div className="space-y-1.5 rounded-xl border border-red-900/40 bg-red-950/20 px-3 py-2.5 text-xs text-red-300">
                  <p className="font-semibold">
                    Currently banned{banExpiresAt ? ` until ${new Date(banExpiresAt).toLocaleDateString("en-GB")}` : " permanently"}
                    {bannedAt ? <span className="font-normal text-red-300/70"> · since {new Date(bannedAt).toLocaleDateString("en-GB")}</span> : null}
                  </p>
                  {currentBanReason
                    ? <p><span className="text-red-300/60">Reason:</span> <span className="text-red-100">{currentBanReason}</span></p>
                    : <p className="italic text-red-300/60">No reason was given.</p>}
                </div>
                <button
                  onClick={handleUnban}
                  disabled={unbanning}
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-900 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800 disabled:opacity-50"
                >
                  {unbanning ? "Lifting ban…" : "Lift ban"}
                </button>
              </div>
            ) : (
              <>
                {!banMode && (
                  <div className="flex gap-2">
                    <button
                      onClick={() => { setBanMode("tban"); clearMessages(); }}
                      className="flex-1 rounded-xl border border-amber-900/50 bg-amber-950/20 py-2 text-xs font-medium text-amber-400 hover:bg-amber-950/40"
                    >
                      Temp ban
                    </button>
                    <button
                      onClick={() => { setBanMode("pban"); clearMessages(); }}
                      className="flex-1 rounded-xl border border-red-900/50 bg-red-950/20 py-2 text-xs font-medium text-red-400 hover:bg-red-950/40"
                    >
                      Perm ban
                    </button>
                  </div>
                )}

                {banMode && (
                  <div className="space-y-2">
                    {banMode === "tban" && (
                      <div>
                        <label className="block text-xs text-zinc-500 mb-1">Duration (days)</label>
                        <input
                          type="number"
                          min={1}
                          max={365}
                          value={banDays}
                          onChange={(e) => setBanDays(e.target.value)}
                          className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-zinc-600"
                        />
                      </div>
                    )}
                    <div>
                      <label className="block text-xs text-zinc-500 mb-1">Reason (shown to user)</label>
                      <textarea
                        value={banReason}
                        onChange={(e) => setBanReason(e.target.value)}
                        placeholder="e.g. Repeated rule violations, spam…"
                        maxLength={500}
                        rows={2}
                        className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-zinc-600 resize-none"
                      />
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => { setBanMode(null); setBanReason(""); }}
                        className="flex-1 rounded-xl border border-zinc-700 bg-zinc-900 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-800"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={handleBan}
                        disabled={banning}
                        className="flex-1 rounded-xl border border-red-900/50 bg-red-950/50 py-2 text-xs font-medium text-red-300 hover:bg-red-950 disabled:opacity-50"
                      >
                        {banning ? "Banning…" : banMode === "tban" ? `Ban for ${banDays}d` : "Ban permanently"}
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          {error   && <p className="text-xs text-red-400">{error}</p>}
          {success && <p className="text-xs text-emerald-400">{success}</p>}
        </div>
      )}
    </div>
  );
}
