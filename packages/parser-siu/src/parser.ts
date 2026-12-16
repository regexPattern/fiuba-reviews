import type { Clase, Docente, Metadata, Oferta } from "./tipos";

const DIAS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

/**
 * Una oferta por cada período lectivo de la página, en el orden en que aparecen (con el filtro
 * en `Todos` puede haber varios). Los períodos que no son cuatrimestres ni cursos de verano se
 * descartan, porque no se pueden representar. Vacío si el texto no es una oferta del SIU.
 */
export function parsearOfertas(text: string): Oferta[] {
  const lines = text.split(/\r?\n/).map((line) => line.trim());
  const carrera = lines.map((line) => line.match(/^Propuesta: (.+)$/)?.[1]).find(Boolean);
  if (!carrera) {
    return [];
  }

  const ofertas: Oferta[] = [];
  let oferta: Oferta | undefined;

  for (const line of lines) {
    const periodo = line.match(/^Período lectivo: (\d{4}) - (\d)/);
    const verano = line.match(/^Período lectivo: \d{4} - Cursos de Verano \d{4}-(\d{4})/);
    const otroPeriodo = line.match(/^Período lectivo: \d{4} - /);
    const actividad = line.match(/^Actividad: (.+) \((.+)\)$/);
    const comision = line.match(/^Comisión: (.+)$/);
    const subcomision = line.match(/^Subcomisión: (.+)$/);
    const docentes = line.match(/^(?:Turno:.*? )?Docentes: (.+)$/);

    const materia = oferta?.materias.at(-1);
    const ultimaComision = materia?.comisiones.at(-1);
    const destino = ultimaComision?.subcomisiones.at(-1) ?? ultimaComision;

    if (periodo) {
      const numero = Number(periodo[2]) === 1 ? 1 : 2;
      oferta = { carrera, cuatrimestre: { numero, anio: Number(periodo[1]) }, materias: [] };
      ofertas.push(oferta);
    } else if (verano) {
      oferta = {
        carrera,
        cuatrimestre: { numero: "verano", anio: Number(verano[1]) },
        materias: []
      };
      ofertas.push(oferta);
    } else if (otroPeriodo) {
      oferta = undefined;
    } else if (actividad && oferta) {
      oferta.materias.push({ nombre: actividad[1]!, codigo: actividad[2]!, comisiones: [] });
    } else if (comision && materia) {
      materia.comisiones.push({
        nombre: comision[1]!,
        docentes: [],
        clases: [],
        subcomisiones: []
      });
    } else if (subcomision && ultimaComision) {
      ultimaComision.subcomisiones.push({ nombre: subcomision[1]!, docentes: [], clases: [] });
    } else if (docentes && destino) {
      destino.docentes = parsearDocentes(docentes[1]!);
    } else if (destino) {
      const clase = parsearClase(line);
      if (clase) {
        destino.clases.push(clase);
      }
    }
  }

  return ofertas;
}

/** Como `parsearOfertas`, pero solo la carrera y el cuatrimestre de cada período. */
export function parsearMetadata(text: string): Metadata[] {
  return parsearOfertas(text).map(({ carrera, cuatrimestre }) => ({ carrera, cuatrimestre }));
}

function parsearDocentes(text: string): Docente[] {
  if (text === "Sin docentes") {
    return [];
  }
  return text.split(", ").map((docente) => {
    const [nombre, rol] = docente.replace(/\)$/, "").split(" (");
    return { nombre: nombre!.trim(), rol: rol ?? null };
  });
}

function parsearClase(line: string): Clase | null {
  const [tipo, dia, horario, aula] = line.split("\t").map((field) => field.trim());
  if (!tipo || !dia || !horario || !DIAS.includes(dia)) {
    return null;
  }

  const [inicio, fin] = horario.split(" a ");
  if (!inicio || !fin) {
    return null;
  }

  return { tipo, dia, inicio, fin, aula: aula || null };
}
