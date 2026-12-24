import { store, useStored } from "./stored";

const keyName = (code: string) => `tala-owner-${code}`;

export const ownerKey = (code: string) => localStorage.getItem(keyName(code));

export const saveOwnerKey = (code: string, key: string) => store(keyName(code), key);

export const useOwner = (code: string) => useStored(keyName(code)) !== null;

const HASH = "#owner=";

export const ownerLink = (code: string) =>
  `${location.origin}/room/${code}/desk${HASH}${ownerKey(code) ?? ""}`;

export function claimFromAddress(code: string) {
  if (!location.hash.startsWith(HASH)) return;
  const key = location.hash.slice(HASH.length);
  if (/^[\w-]{32}$/.test(key)) saveOwnerKey(code, key);
  history.replaceState(null, "", location.pathname);
}
