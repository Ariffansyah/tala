"use client";

import Link from "next/link";
import { useState } from "react";
import { usePhoneOrigin } from "@/lib/useOrigin";
import { Fold } from "./Fold";
import { QrCode } from "./QrCode";

export function Share({ code }: { code: string }) {
  const origin = usePhoneOrigin();
  const [message, setMessage] = useState<string | null>(null);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${location.origin}/room/${code}`);
      setMessage("Room link copied.");
    } catch {
      setMessage("Copying was blocked. Copy the address from the browser instead.");
    }
  };

  return (
    <Fold title="Add a phone" note="Measure the room with a spare phone, or only with yours.">
      <div className="flex flex-wrap items-start gap-x-8 gap-y-5">
        {origin && (
          <QrCode
            text={`${origin}/room/${code}`}
            label={`QR code for the room ${code}`}
            className="size-40"
          />
        )}
        <div className="min-w-64 flex-1">
          <p className="max-w-prose text-muted">
            {origin === null
              ? "Phones only allow a microphone on an https address, and this address is not one, so there is no code to scan. The README explains how to put Tala online."
              : "Scan the code with a spare phone, tap the spot it sits in, then choose Listen from here. One phone per spot is enough. With a single phone, walk the room: it measures each spot for 15 seconds."}
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Link href={`/room/${code}/walk`} className="btn">
              Walk the room
            </Link>
            <button type="button" className="btn" onClick={() => void copy()}>
              Copy room link
            </button>
          </div>
          <p className="mt-2 text-sm text-muted empty:hidden" role="status">
            {message}
          </p>
        </div>
      </div>
    </Fold>
  );
}
