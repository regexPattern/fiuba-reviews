import { normalizarNombre } from "@/model/nombres";

export const ROLES = [
  "profesor consulto",
  "profesor titular",
  "profesor asociado",
  "profesor adjunto",
  "jefe de trabajos prácticos",
  "ayudante",
  "responsable asignatura"
] as const;

export type Rol = (typeof ROLES)[number];

const REGLAS_ROL: [RegExp, Rol][] = [
  [/^profesor(\/?a)? consult[oa]/, "profesor consulto"],
  [/^(profesor(\/?a)? )?titular/, "profesor titular"],
  [/^profesor(\/?a)? asociad[oa]/, "profesor asociado"],
  [/^profesor(\/?a)? adjunt[oa]/, "profesor adjunto"],
  [/^(jef(e|a|e\/a) (de )?trabajos practicos|jtp)$/, "jefe de trabajos prácticos"],
  [/^ayudante\b/, "ayudante"],
  [/^responsable (de )?asignatura$/, "responsable asignatura"]
];

export function mapearRol(rolSiu: string | null): Rol | null {
  if (!rolSiu) {
    return null;
  }
  const rol = normalizarNombre(rolSiu).toLocaleLowerCase("es");
  return REGLAS_ROL.find(([regla]) => regla.test(rol))?.[1] ?? null;
}

export function rolPrincipal(roles: (string | null)[]): Rol | null {
  return ROLES.find((r) => roles.some((s) => mapearRol(s) === r)) ?? null;
}

export function prioridadRol(rol: Rol | null): number {
  return rol ? ROLES.indexOf(rol) : ROLES.length;
}
