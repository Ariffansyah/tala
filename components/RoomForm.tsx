"use client";

import Link from "next/link";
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
      <label htmlFor="room-code" className="block text-sm font-bold">
        Room code
      </label>
      <div className="mt-1.5 flex gap-2">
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
          className="field min-w-0 flex-1"
        />
        <button type="submit" className="btn btn-primary btn-big shrink-0" disabled={busy}>
          Join room
        </button>
      </div>
      <p id="room-code-help" className="mt-2 text-sm text-muted" aria-live="polite">
        {problem ? (
          <span className="font-bold text-ink">{problem}</span>
        ) : (
          "No room yet? Type a name for one, or leave it blank for a random code."
        )}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className="btn" disabled={busy} onClick={() => void create()}>
          {busy ? "Creating the room" : "Create a room"}
        </button>
        <Link href="/sample" className="btn">
          See a sample room
        </Link>
      </div>
    </form>
  );
}
