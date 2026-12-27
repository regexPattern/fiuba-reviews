export type Sede = "paseo-colon" | "las-heras" | "virtual";

export function leerSedes(aula: string | null): Sede[] {
  return (aula ?? "").split(",").flatMap((a) => leerSede(a.trim()) ?? []);
}

function leerSede(aula: string): Sede | null {
  // El SIU publica las clases virtuales como «Clase Virtual-PC».
  if (/virtual/i.test(aula)) {
    return "virtual";
  }
  if (/[- ]LH$/i.test(aula)) {
    return "las-heras";
  }
  return /[- ]PC$/i.test(aula) ? "paseo-colon" : null;
}
