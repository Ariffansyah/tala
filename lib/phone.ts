import { readStored, store, useStored } from "./stored";

const PHONE_ID = "tala-phone-id";
export const PHONE_HASH = "#phone=";

const passName = (code: string) => `tala-phone-${code}`;

/** Shows the server that the owner set this phone up. It cannot change the room. */
export const usePass = (code: string) => useStored(passName(code));

export const keepPass = (code: string, pass: string) => store(passName(code), pass);

/** The pass is the hash of the owner key, which the server keeps too. */
export async function keepPassFrom(code: string, ownerKey: string) {
  // Browsers leave this out on plain http, where a phone cannot listen either.
  if (!crypto.subtle) return;
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ownerKey));
  const hex = Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, "0"));
  keepPass(code, hex.join(""));
}

/** Goes with every reading. The id is secret and survives a reload, so this phone keeps its zone. */
export function phoneProof(code: string) {
  let phone = readStored(PHONE_ID, "sessionStorage");
  if (!phone) {
    phone = crypto.getRandomValues(new Uint32Array(4)).join("-");
    store(PHONE_ID, phone, "sessionStorage");
  }
  return { phone, pass: readStored(passName(code)) };
}
