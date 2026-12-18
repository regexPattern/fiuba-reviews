import { useCallback, useSyncExternalStore } from "react";

export function useMediaQuery(query: string) {
  const suscribir = useCallback(
    (onChange: () => void) => {
      const lista = window.matchMedia(query);
      lista.addEventListener("change", onChange);
      return () => lista.removeEventListener("change", onChange);
    },
    [query]
  );

  return useSyncExternalStore(
    suscribir,
    () => window.matchMedia(query).matches,
    () => false
  );
}
