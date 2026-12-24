import { useSyncExternalStore } from "react";

const never = () => () => {};

export const usePhoneOrigin = () =>
  useSyncExternalStore(
    never,
    () => (location.protocol === "https:" ? location.origin : null),
    () => ""
  );
