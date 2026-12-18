import { useSyncExternalStore } from "react";

export type Plataforma = "pc" | "mac" | "android" | "ios";

/** Los iPad se detectan como Mac, porque desde iPadOS 13 mandan el mismo user agent. */
export function detectarPlataforma(userAgent: string): Plataforma {
  if (/Android/i.test(userAgent)) {
    return "android";
  }
  if (/iPhone|iPod/i.test(userAgent)) {
    return "ios";
  }
  if (/Macintosh|iPad/i.test(userAgent)) {
    return "mac";
  }
  return "pc";
}

export const usaCmd = (plataforma: Plataforma) => plataforma === "mac" || plataforma === "ios";

const subscribe = () => () => {};

const plataformaSnapshot = () => detectarPlataforma(navigator.userAgent);

const plataformaServerSnapshot = (): Plataforma => "pc";

export function usePlataforma() {
  return useSyncExternalStore(subscribe, plataformaSnapshot, plataformaServerSnapshot);
}
