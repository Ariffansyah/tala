"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { UNREACHABLE } from "@/lib/link";
import { saveOwnerKey } from "@/lib/owner";
import { isRoomCode, normalizeRoomCode } from "@/lib/readings";

export function RoomForm() {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const code = normalizeRoomCode(value);

  const checkCode = () => {
    if (isRoomCode(code)) return true;
    setProblem("Use 3 to 24 letters, numbers or hyphens, like lab-204.");
    return false;
  };

  const create = async () => {
    if (code && !checkCode()) return;
    setBusy(true);
    setProblem(null);
    try {
      const response = await fetch("/api/rooms", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(code ? { code } : {}),
      });
      const body: { code?: string; ownerKey?: string; error?: string } = await response.json();
      if (response.ok && body.code && body.ownerKey) {
        saveOwnerKey(body.code, body.ownerKey);
        router.push(`/room/${body.code}`);
        return;
      }
      setProblem(body.error ?? "The room could not be created. Try again.");
    } catch {
      setProblem(UNREACHABLE);
    }
    setBusy(false);
  };

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (checkCode()) router.push(`/room/${code}`);
      }}
    >
      <label htmlFor="room-code" className="block font-medium">
        Room code
      </label>
      <input
        id="room-code"
        value={value}
        onChange={(event) => {
          setValue(event.target.value);
          setProblem(null);
        }}
        placeholder="lab-204"
        autoComplete="off"
        autoCapitalize="none"
        autoCorrect="off"
        enterKeyHint="go"
        spellCheck={false}
        maxLength={40}
        aria-invalid={problem !== null}
        aria-describedby="room-code-help"
        className="field mt-2 font-mono"
      />
      <p id="room-code-help" className="mt-2 text-sm text-muted" aria-live="polite">
        {problem ? (
          <span className="font-medium text-ink">{problem}</span>
        ) : (
          "Join with a code, or name a new room. Blank gets a random code."
        )}
      </p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button type="submit" className="btn btn-primary" disabled={busy}>
          Join Room
        </button>
        <button type="button" className="btn" disabled={busy} onClick={() => void create()}>
          {busy ? "Creating" : "Create Room"}
        </button>
      </div>
    </form>
  );
}
