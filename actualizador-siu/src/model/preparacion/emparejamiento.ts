import type { MateriaPreparada } from "./preparacion";
import type { SincronizacionCodigos } from "@/model/codigos";
import type { MateriaOfertada } from "@/model/ofertas";
import {
  type DocenteEmparejado,
  type DocenteRegistrado,
  emparejarDocentes
} from "@/model/docentes";
import { resumirMenciones } from "@/model/revision/contexto";

type DocenteNuevo = Extract<DocenteEmparejado, { estado: "nuevo" }>;

export type DependenciasEmparejamiento = {
  getDocentesRegistrados: (codigosMaterias: string[]) => Promise<Map<string, DocenteRegistrado[]>>;
  getColegasDocentes: (
    codigosDocentes: string[]
  ) => Promise<Map<string, Omit<DocenteRegistrado, "codigoMateria">[]>>;
  getComentariosDocentes: (
    codigosDocentes: string[]
  ) => Promise<Map<string, { contenido: string }[]>>;
  getRecibidoDesdeVinculo: (
    codigosDocentes: string[]
  ) => Promise<Map<string, NonNullable<DocenteRegistrado["recibidoDesdeVinculo"]>>>;
};

export async function emparejarMaterias(
  materias: MateriaOfertada[],
  sincronizacionCodigos: SincronizacionCodigos,
  dependencias: DependenciasEmparejamiento
): Promise<MateriaPreparada[]> {
  const materiasSinRegistrar = new Set(sincronizacionCodigos.sinRegistrar.map((m) => m.codigo));
  const materiasNoIdentificadas = sincronizacionCodigos.pendientes.map((m) => m.codigo);
  const materiasBuscadas = (codigo: string) =>
    materiasSinRegistrar.has(codigo) ? [codigo, ...materiasNoIdentificadas] : [codigo];

  const docentesRegistrados = await dependencias.getDocentesRegistrados(
    unicos(materias.flatMap((m) => materiasBuscadas(m.codigo)))
  );
  const colegas = await dependencias.getColegasDocentes(
    unicos([...docentesRegistrados.values()].flat().map((d) => d.codigo))
  );

  const emparejadas = materias.map((materia) => {
    const { codigo, nombre, cuatrimestre, carreras, catedras, resolucion } = materia;
    const docentesSiu = catedras.flatMap((c) => c.docentes);
    return {
      codigo,
      nombre,
      cuatrimestre,
      carreras,
      catedras,
      resolucion,
      docentes: Object.fromEntries(
        materiasBuscadas(codigo).map((materiaBuscada) => [
          materiaBuscada,
          emparejarDocentes(
            materiaBuscada,
            docentesSiu,
            docentesRegistrados.get(materiaBuscada) ?? [],
            catedras,
            colegas
          )
        ])
      )
    };
  });

  const docentesNuevos = emparejadas.flatMap((m) =>
    Object.values(m.docentes)
      .flat()
      .filter((d): d is DocenteNuevo => d.estado === "nuevo")
  );
  const [comentarios, recibidos] = await Promise.all([
    dependencias.getComentariosDocentes(
      unicos(docentesNuevos.flatMap((d) => d.candidatos.map((c) => c.codigo)))
    ),
    dependencias.getRecibidoDesdeVinculo(
      unicos(docentesNuevos.flatMap((d) => (d.anterior ? [d.anterior.codigo] : [])))
    )
  ]);

  const contextualizar = (d: DocenteNuevo): DocenteNuevo => ({
    ...d,
    anterior: d.anterior && {
      ...d.anterior,
      recibidoDesdeVinculo: recibidos.get(d.anterior.codigo)
    },
    candidatos: d.candidatos.map((c) => ({
      ...c,
      menciones: resumirMenciones(d.nombreSiu, c.nombre, comentarios.get(c.codigo) ?? [])
    }))
  });

  return emparejadas.map((materia) => ({
    ...materia,
    docentes: Object.fromEntries(
      Object.entries(materia.docentes).map(([codigo, docentes]) => [
        codigo,
        docentes.map((d) => (d.estado === "nuevo" ? contextualizar(d) : d))
      ])
    )
  }));
}

function unicos(codigos: string[]) {
  return [...new Set(codigos)];
}
