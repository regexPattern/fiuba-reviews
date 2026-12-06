"use client";

import { useSyncExternalStore } from "react";
import { leerProgreso, type Progreso } from "@/lib/progreso";

const CLAVE = "actualizador-siu:progreso";
const suscriptores = new Set<() => void>();

function avisar() {
  for (const suscriptor of suscriptores) suscriptor();
}

export function cargarProgreso() {
  return leerProgreso(localStorage.getItem(CLAVE));
}

export function guardarProgreso(cambios: Partial<Progreso>) {
  localStorage.setItem(CLAVE, JSON.stringify({ ...cargarProgreso(), ...cambios }));
  avisar();
}

export function descartarProgreso() {
  localStorage.removeItem(CLAVE);
  avisar();
}

function suscribir(suscriptor: () => void) {
  suscriptores.add(suscriptor);
  window.addEventListener("storage", suscriptor);
  return () => {
    suscriptores.delete(suscriptor);
    window.removeEventListener("storage", suscriptor);
  };
}

/** Indica si hay una revisión guardada. En el servidor no se sabe, así que da `false`. */
export function useHayProgreso() {
  return useSyncExternalStore(
    suscribir,
    () => localStorage.getItem(CLAVE) !== null,
    () => false
  );
}
