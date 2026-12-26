import type { AporteCarrera, ComisionUnificada } from "@/model/ofertas";
import type { CampoDocentes, Subcomision } from "@fiuba-reviews/parser-siu";
import { normalizarNombre } from "@/model/nombres";
import { claveComision, firmarDocentes } from "@/model/preparacion/comisiones";
import { describirHorarios } from "@/model/preparacion/horarios";

export type Comparado = { texto: string; esDiferencia: boolean };

export type ListaPublicada = { carreras: string[]; docentes: Comparado[] };

export type ParteComparada = {
  comision: string;
  subcomision?: string;
  campoDocentes: CampoDocentes;
  docentes: Comparado[];
  horarios: Comparado[];
};

/** Lo que distingue a un aporte de los otros envíos de la misma carrera. */
export type AporteComparado = { partes: ParteComparada[]; faltantes: string[] };

export type Segmento = { texto: string; esDiferencia: boolean };

type Parte = Omit<ParteComparada, "docentes" | "horarios"> & {
  docentes: string[];
  horarios: string[];
};

export function compararVersiones({ versiones }: ComisionUnificada): ListaPublicada[] {
  const listas = [...Map.groupBy(versiones, (v) => firmarDocentes(v.docentes)).values()].map(
    (grupo) => ({
      carreras: [...new Set(grupo.map((v) => v.carrera))],
      docentes: grupo[0]!.docentes.map((d) => d.nombre)
    })
  );
  const conDocentes = listas.map((l) => l.docentes).filter((docentes) => docentes.length > 0);
  return listas.map(({ carreras, docentes }) => ({
    carreras,
    docentes: comparar(docentes, conDocentes, normalizarNombre)
  }));
}

export function compararAportes(aportes: AporteCarrera[]): AporteComparado[] {
  const porAporte = aportes.map(leerPartes);
  const distintas = [...new Set(porAporte.flatMap((partes) => [...partes.keys()]))].filter(
    (clave) => new Set(porAporte.map((partes) => firmarParte(partes.get(clave)))).size > 1
  );
  return porAporte.map((partes) => ({
    partes: distintas.flatMap((clave) => {
      const parte = partes.get(clave);
      if (!parte) {
        return [];
      }
      const publicadas = porAporte.flatMap((otras) => otras.get(clave) ?? []);
      return [
        {
          ...parte,
          docentes: comparar(
            parte.docentes,
            publicadas.map((p) => p.docentes)
          ),
          horarios: comparar(
            parte.horarios,
            publicadas.map((p) => p.horarios)
          )
        }
      ];
    }),
    faltantes: distintas.flatMap((clave) => {
      if (partes.has(clave)) {
        return [];
      }
      const { comision, subcomision } = porAporte.find((otras) => otras.has(clave))!.get(clave)!;
      return [subcomision ?? comision];
    })
  }));
}

/** Separa las letras que distinguen a dos nombres casi iguales. */
export function compararGrafias(a: string, b: string): [Segmento[], Segmento[]] {
  const letrasA = [...a.trim().replace(/\s+/g, " ")];
  const letrasB = [...b.trim().replace(/\s+/g, " ")];
  const largoMinimo = Math.min(letrasA.length, letrasB.length);
  const coinciden = (i: number, j: number) =>
    normalizarNombre(letrasA[i]!) === normalizarNombre(letrasB[j]!);

  let inicio = 0;
  while (inicio < largoMinimo && coinciden(inicio, inicio)) {
    inicio++;
  }
  let fin = 0;
  while (
    fin < largoMinimo - inicio &&
    coinciden(letrasA.length - 1 - fin, letrasB.length - 1 - fin)
  ) {
    fin++;
  }
  const separar = (letras: string[]) =>
    [
      { texto: letras.slice(0, inicio).join(""), esDiferencia: false },
      { texto: letras.slice(inicio, letras.length - fin).join(""), esDiferencia: true },
      { texto: letras.slice(letras.length - fin).join(""), esDiferencia: false }
    ].filter((s) => s.texto);
  return [separar(letrasA), separar(letrasB)];
}

function comparar(
  textos: string[],
  listas: string[][],
  clave: (texto: string) => string = (texto) => texto
): Comparado[] {
  const conjuntos = listas.map((lista) => new Set(lista.map(clave)));
  return textos.map((texto) => ({
    texto,
    esDiferencia: conjuntos.some((conjunto) => !conjunto.has(clave(texto)))
  }));
}

function leerPartes({ comisiones }: AporteCarrera): Map<string, Parte> {
  const partes = new Map<string, Parte>();
  const agregar = (publicada: Subcomision, comision: string, subcomision?: string) => {
    const clave = [comision, subcomision ?? ""].map(claveComision).join("\n");
    const previa = partes.get(clave);
    partes.set(clave, {
      comision,
      subcomision,
      campoDocentes: publicada.campoDocentes,
      docentes: [...(previa?.docentes ?? []), ...publicada.docentes.map(describirDocente)],
      horarios: [...(previa?.horarios ?? []), ...describirHorarios(publicada.clases)]
    });
  };
  for (const comision of comisiones) {
    agregar(comision, comision.nombre);
    for (const subcomision of comision.subcomisiones) {
      agregar(subcomision, comision.nombre, subcomision.nombre);
    }
  }
  return partes;
}

function firmarParte(parte: Parte | undefined) {
  return (
    parte &&
    JSON.stringify([parte.campoDocentes, parte.docentes.toSorted(), parte.horarios.toSorted()])
  );
}

function describirDocente({ nombre, rol }: { nombre: string; rol: string | null }) {
  return rol ? `${normalizarNombre(nombre)} (${rol})` : normalizarNombre(nombre);
}
