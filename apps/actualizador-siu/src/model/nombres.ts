import { z } from "zod";

export const SchemaNombreGenerado = z.object({
  nombres: z.string(),
  apellidos: z.string().refine((s) => s.trim().length > 0)
});
export type NombreGenerado = z.infer<typeof SchemaNombreGenerado>;

export const CONECTORES_APELLIDOS = new Set([
  "DA",
  "DE",
  "DEL",
  "DELLA",
  "DI",
  "DOS",
  "DU",
  "LA",
  "LAS",
  "LE",
  "LO",
  "LOS",
  "VAN",
  "VON",
  "Y"
]);

export function normalizarNombre(nombre: string) {
  return nombre
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLocaleUpperCase("es");
}

export function esNombreCompleto(nombreSiu: string, nombre: NombreGenerado | undefined) {
  if (!nombre?.apellidos.trim()) {
    return false;
  }
  return nombre.nombres.trim().length > 0 || !/\s/.test(nombreSiu.trim());
}

export function partesPorDefecto(nombreSiu: string): { apellidos: string; nombres: string } {
  const palabras = nombreSiu.trim().split(/\s+/).filter(Boolean);
  const normalizadas = palabras.map(normalizarNombre);
  let largo = 1;
  while (largo < palabras.length - 1 && CONECTORES_APELLIDOS.has(normalizadas[largo - 1]!)) {
    largo++;
  }
  return {
    apellidos: palabras.slice(0, largo).join(" "),
    nombres: palabras.slice(largo).join(" ")
  };
}

export function capitalizarNombre(texto: string) {
  return texto
    .trim()
    .split(/\s+/)
    .map((palabra, i) => {
      const minuscula = palabra.toLocaleLowerCase("es");
      if (i > 0 && CONECTORES_APELLIDOS.has(normalizarNombre(palabra))) {
        return minuscula;
      }
      return minuscula.replace(
        /(^|['-])(\p{L})/gu,
        (_, previo, letra) => `${previo}${letra.toLocaleUpperCase("es")}`
      );
    })
    .join(" ");
}

export function nombreCortoPorDefecto(nombreSiu: string) {
  return capitalizarNombre(partesPorDefecto(nombreSiu).apellidos);
}
