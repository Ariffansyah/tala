import { store, useStored } from "./stored";

const keyName = (code: string) => `tala-owner-${code}`;

export const ownerKey = (code: string) => localStorage.getItem(keyName(code));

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

async function opensRoom(code: string, key: string) {
  try {
    const response = await fetch(`/api/rooms/${code}/owner`, {
      method: "POST",
      headers: { authorization: `Bearer ${key}` },
    });
    return response.ok;
  } catch {
    return false;
  }
}

export async function claimFromAddress(code: string) {
  if (!location.hash.startsWith(HASH)) return;
  const key = location.hash.slice(HASH.length);
  history.replaceState(null, "", location.pathname);
  if (!/^[\w-]{32}$/.test(key)) return;
  const kept = ownerKey(code);
  // The stored key may be the only copy, so a made-up link must not replace it.
  if (kept === null || kept === key || (await opensRoom(code, key))) {
    saveOwnerKey(code, key);
    markLinkSaved(code);
  }
}
