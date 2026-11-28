import { useEffect, useSyncExternalStore } from "react";
import { aplicarTema, CLAVE_TEMA, esTema, type Tema } from "@/lib/tema";

/* Evento propio porque `storage` solo se dispara en las otras pestañas. */
const EVENTO_TEMA = "cambio-tema";

function suscribir(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(EVENTO_TEMA, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(EVENTO_TEMA, onChange);
  };
}

function leerTema(): Tema {
  const tema = localStorage.getItem(CLAVE_TEMA);
  return esTema(tema) ? tema : "sistema";
}

/** Devuelve el tema elegido y una función para cambiarlo, que lo guarda y lo aplica. */
export function useTema() {
  const tema = useSyncExternalStore(suscribir, leerTema, () => "sistema" as const);

  /* Con `sistema` hay que seguir los cambios del SO; también reaplica lo que cambie otra pestaña. */
  useEffect(() => {
    aplicarTema(tema);
    if (tema !== "sistema") return;
    const lista = window.matchMedia("(prefers-color-scheme: dark)");
    const handleChange = () => aplicarTema("sistema");
    lista.addEventListener("change", handleChange);
    return () => lista.removeEventListener("change", handleChange);
  }, [tema]);

  function setTema(nuevo: Tema) {
    localStorage.setItem(CLAVE_TEMA, nuevo);
    window.dispatchEvent(new Event(EVENTO_TEMA));
  }

  return [tema, setTema] as const;
}
