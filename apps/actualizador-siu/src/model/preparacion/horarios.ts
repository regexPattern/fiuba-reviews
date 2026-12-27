import type { Clase } from "@fiuba-reviews/parser-siu";

type Franja = Pick<Clase, "dia" | "inicio" | "fin">;

const DIAS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

export function seSuperponen(a: Clase[], b: Clase[]) {
  return a.some((x) => b.some((y) => x.dia === y.dia && x.inicio < y.fin && y.inicio < x.fin));
}

/** Dos versiones de una misma comisión deberían coincidir al menos en parte de su horario. */
export function sonHorariosIncompatibles(a: Clase[], b: Clase[]) {
  return a.length > 0 && b.length > 0 && !seSuperponen(a, b);
}

export function tienenMismoHorario(a: Clase[], b: Clase[]) {
  return a.length > 0 && describirHorarios(a).join() === describirHorarios(b).join();
}

export function describirHorarios(clases: Clase[]) {
  return juntarFranjas(clases).map(describirFranja);
}

export function describirSuperposiciones(a: Clase[], b: Clase[]) {
  const comunes = juntarFranjas(a).flatMap((x) =>
    juntarFranjas(b).flatMap((y): Franja[] => {
      const inicio = x.inicio > y.inicio ? x.inicio : y.inicio;
      const fin = x.fin < y.fin ? x.fin : y.fin;
      return x.dia === y.dia && inicio < fin ? [{ dia: x.dia, inicio, fin }] : [];
    })
  );
  return comunes.map(describirFranja);
}

export function describirFranja({
  dia,
  inicio,
  fin
}: {
  dia: string;
  inicio: string;
  fin: string;
}) {
  return `${dia} de ${inicio} a ${fin}`;
}

// El SIU separa la teórica y la práctica aunque se dicten seguidas.
function juntarFranjas(clases: Clase[]): Franja[] {
  const ordenadas = clases.toSorted(
    (a, b) => DIAS.indexOf(a.dia) - DIAS.indexOf(b.dia) || a.inicio.localeCompare(b.inicio)
  );
  const juntas: Franja[] = [];
  for (const { dia, inicio, fin } of ordenadas) {
    const ultima = juntas.at(-1);
    if (ultima?.dia !== dia || ultima.fin < inicio) {
      juntas.push({ dia, inicio, fin });
    } else if (ultima.fin < fin) {
      ultima.fin = fin;
    }
  }
  return juntas;
}
