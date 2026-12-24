import { store, useStored } from "./stored";

const keyName = (code: string) => `tala-owner-${code}`;

export const ownerKey = (code: string) => localStorage.getItem(keyName(code));

export const saveOwnerKey = (code: string, key: string) => store(keyName(code), key);

export const useOwner = (code: string) => useStored(keyName(code)) !== null;

const HASH = "#owner=";

export const ownerLink = (code: string) =>
  `${location.origin}/room/${code}/desk${HASH}${ownerKey(code) ?? ""}`;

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
  if (kept === null || (kept !== key && (await opensRoom(code, key)))) saveOwnerKey(code, key);
}
