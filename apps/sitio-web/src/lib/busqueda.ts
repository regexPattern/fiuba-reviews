import Fuse, { type FuseResult } from "fuse.js";
import { normalizar } from "./utils";

/** Índices `[inicio, fin]` (inclusivo) del texto que matchea la query de
 * búsqueda. Sirven para resaltar el match en la UI. */
export type Rango = readonly [number, number];

/** Crea el índice para búsquedas fuzzy sobre los `items` según las `keys`, y
 * devuelve la función de búsqueda. */
export function crearIndiceDeBusqueda<T>(items: T[], keys: (keyof T & string)[]) {
  const fuse = new Fuse(items, {
    keys,
    ignoreDiacritics: true,
    ignoreLocation: true,
    threshold: 0.35,
    includeMatches: true,
    /*
     * Las palabras separadas por espacios se buscan en cualquier orden y tienen que estar todas.
     */
    useExtendedSearch: true
  });

  /* Las palabras de la query no tienen espacios, así que unir las keys con uno
   * no genera matches entre keys distintas. */
  const textos = items.map((item) => keys.map((k) => normalizar(String(item[k] ?? ""))).join(" "));

  return (query: string): FuseResult<T>[] => {
    const palabras = normalizar(query).split(/\s+/).filter(Boolean);
    if (palabras.length === 0) {
      return items.map((item, refIndex) => ({ item, refIndex }));
    }

    const exactas: FuseResult<T>[] = [];
    const aproximadas: FuseResult<T>[] = [];
    for (const resultado of fuse.search(query)) {
      const texto = textos[resultado.refIndex];
      const esExacta = palabras.every((p) => texto.includes(p));
      (esExacta ? exactas : aproximadas).push(resultado);
    }
    exactas.sort((a, b) => a.refIndex - b.refIndex);
    return [...exactas, ...aproximadas];
  };
}
