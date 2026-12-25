import { useEffect, useState } from "react";
import { keepPass, keepPassFrom, PHONE_HASH } from "./phone";
import { isRoomCode } from "./readings";
import { readStored, store, useStored } from "./stored";

const keyName = (code: string) => `tala-owner-${code}`;

export const ownerKey = (code: string) => readStored(keyName(code));

export const saveOwnerKey = (code: string, key: string) => store(keyName(code), key);

export const useOwner = (code: string) => useStored(keyName(code)) !== null;

const savedName = (code: string) => `tala-link-saved-${code}`;

export const markLinkSaved = (code: string) => store(savedName(code), "yes");

/** True for an owner who has not kept the owner link yet. */
export function useUnsavedLink(code: string) {
  const saved = useStored(savedName(code)) !== null;
  return useOwner(code) && !saved;
}

const HASH = "#owner=";

export const ownerLink = (code: string) =>
  `${location.origin}/room/${code}/desk${HASH}${ownerKey(code) ?? ""}`;

export async function copyOwnerLink(code: string) {
  try {
    await navigator.clipboard.writeText(ownerLink(code));
    return true;
  } catch {
    return false;
  }
}

/** Null when the server could not say. */
async function opensRoom(code: string, key: string) {
  try {
    const { ok, status } = await fetch(`/api/rooms/${code}/owner`, {
      method: "POST",
      headers: { authorization: `Bearer ${key}` },
    });
    return ok || (status === 403 ? false : null);
  } catch {
    return null;
  }
}

const cleanAddress = () => history.replaceState(null, "", location.pathname + location.search);

async function claimFromAddress(code: string) {
  const { hash } = location;
  if (hash.startsWith(PHONE_HASH)) {
    const pass = hash.slice(PHONE_HASH.length);
    if (/^[0-9a-f]{64}$/.test(pass)) keepPass(code, pass);
    cleanAddress();
    return null;
  }
  if (!hash.startsWith(HASH)) return null;
  const key = hash.slice(HASH.length);
  const opens =
    key === ownerKey(code) || (/^[\w-]{32}$/.test(key) ? await opensRoom(code, key) : false);
  // The address may hold the only copy of the key, so it stays there until the server has answered.
  if (opens === null) return "The owner link could not be checked. Reload the page to try again.";
  if (location.hash === hash) cleanAddress();
  if (!opens) return "That owner link does not open this room.";
  saveOwnerKey(code, key);
  markLinkSaved(code);
  return null;
}

/** Takes an owner key or a phone's pass out of the address. Says what went wrong, if anything did. */
export function useOwnerLink(code: string) {
  const [problem, setProblem] = useState<string | null>(null);
  useEffect(() => {
    if (!isRoomCode(code)) return;
    const claim = async () => {
      setProblem(await claimFromAddress(code));
      const key = ownerKey(code);
      if (key) await keepPassFrom(code, key);
    };
    // Next takes over the address after the first effects. A key removed before that comes back later.
    const first = setTimeout(claim);
    addEventListener("hashchange", claim);
    return () => {
      clearTimeout(first);
      removeEventListener("hashchange", claim);
    };
  }, [code]);
  return problem;
}
