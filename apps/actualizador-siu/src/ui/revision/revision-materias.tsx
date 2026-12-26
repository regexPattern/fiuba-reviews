import type { MateriaConOferta } from "@/model/revision/materia-con-oferta";
import type { NombrePropuesto, PedidoNombres } from "@/model/revision/nombres-generados";
import { Database } from "@withicons/react/line";
import { useState, useTransition } from "react";
import { armarPedido, type Probabilidades } from "@/model/revision/puntuacion";
import {
  aplicarNombresPropuestos,
  aplicarPuntuacionIa,
  confirmarNombre,
  decidirGrafias,
  deshacerGrafias,
  deshacerPuntuacionIa,
  docentesDelGrupo,
  editarNombre,
  elegirAporte,
  elegirDocente,
  estaAlDia,
  estaApartada,
  marcarReasignacion,
  materiasConAvisos,
  materiasConNombresSinConfirmar,
  materiasEnRevision,
  materiasPorDecidir,
  materiasRevisadas,
  planificarAplicacion,
  resumenMateria,
  type EstadoRevision,
  type GrupoDocentes,
  type MateriaEnRevision
} from "@/model/revision/revision";
import { aplicarRevision } from "@/server/aplicar";
import { Progreso } from "@/ui/shared/progreso";
import { SpinnerCarga } from "@/ui/shared/spinner-carga";
import { TextoAlternado } from "@/ui/shared/texto-alternado";
import { mostrarError } from "@/ui/shared/toasts";
import { DetalleMateria } from "./detalle-materia";
import { ListaMaterias } from "./lista-materias";

export type Resultado = Extract<Awaited<ReturnType<typeof aplicarRevision>>, { ok: true }>;

export function RevisionMaterias({
  inicial,
  onAplicada
}: {
  inicial: EstadoRevision;
  onAplicada: (resultado: Resultado) => void;
}) {
  const [estado, setEstado] = useState(inicial);
  const [codigoActivo, setCodigoActivo] = useState<string>();
  const [puntuacionesEnCurso, setPuntuacionesEnCurso] = useState<Record<string, boolean>>({});
  const [generacionesEnCurso, setGeneracionesEnCurso] = useState<Record<string, boolean>>({});
  const [estaAplicando, iniciarAplicacion] = useTransition();

  function aplicar() {
    const planificaciones = planificarAplicacion(estado);
    if (!planificaciones.length) {
      return;
    }
    iniciarAplicacion(async () => {
      try {
        const respuesta = await aplicarRevision(planificaciones);
        if (respuesta.ok) {
          onAplicada(respuesta);
        } else {
          mostrarError(respuesta.error);
        }
      } catch {
        mostrarError("No se recibió la respuesta del servidor al aplicar la revisión.");
      }
    });
  }

  async function puntuarGrupo(materia: MateriaEnRevision, grupo: GrupoDocentes) {
    const { codigo } = materia;
    const clave = clavePuntuacion(codigo, grupo);
    if (materia.tipo === "solo-nombres" || puntuacionesEnCurso[clave]) {
      return;
    }
    setPuntuacionesEnCurso((actuales) => ({ ...actuales, [clave]: true }));
    const { probabilidades, error } = await puntuar({
      ...materia,
      docentes: docentesDelGrupo(materia.docentes, grupo)
    });
    setPuntuacionesEnCurso((actuales) => ({ ...actuales, [clave]: false }));
    if (error) {
      mostrarError(`${codigo} · ${error}`);
    } else if (probabilidades) {
      setEstado((actual) => aplicarPuntuacionIa(actual, codigo, grupo, probabilidades));
    }
  }

  async function generarNombres(codigo: string, pedido: PedidoNombres) {
    if (!pedido.nombresSiu.length || generacionesEnCurso[codigo]) {
      return;
    }
    setGeneracionesEnCurso((actuales) => ({ ...actuales, [codigo]: true }));
    const { nombres, error } = await pedirNombres(pedido);
    setGeneracionesEnCurso((actuales) => ({ ...actuales, [codigo]: false }));
    if (error) {
      mostrarError(`${codigo} · ${error}`);
    } else if (nombres) {
      setEstado((actual) => aplicarNombresPropuestos(actual, codigo, nombres));
    }
  }

  const materias = materiasEnRevision(estado);
  const revisadas = materiasRevisadas(estado);
  const apartadas = materias.filter(estaApartada);
  const alDia = materias.filter(estaAlDia);
  const porActualizar = materias.filter((m) => !estaApartada(m) && !estaAlDia(m));
  const activa =
    materias.find((m) => m.codigo === codigoActivo) ?? porActualizar[0] ?? alDia[0] ?? apartadas[0];
  const resumen = activa ? resumenMateria(estado, activa.codigo) : null;

  return (
    <div className="mx-auto flex min-h-0 w-full max-w-6xl flex-1 flex-col space-y-1 px-6 pt-8">
      <p className="rotulo text-fiuba-oscuro">Paso 2 de 2</p>
      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <aside className="flex max-h-[45%] min-h-0 shrink-0 flex-col border-b border-stone-200 md:max-h-none md:w-80 md:border-r md:border-b-0">
          <header className="pr-6 pb-4">
            <h1 className="flex flex-wrap items-center gap-2 text-xl/8 font-medium tracking-tight">
              Materias resueltas
              <Progreso resueltos={revisadas.size} total={porActualizar.length} />
            </h1>
          </header>
          <ListaMaterias
            porActualizar={porActualizar}
            alDia={alDia}
            apartadas={apartadas}
            codigoActivo={activa?.codigo}
            revisadas={revisadas}
            porDecidir={materiasPorDecidir(estado)}
            sinConfirmar={materiasConNombresSinConfirmar(estado)}
            conAvisos={materiasConAvisos(estado)}
            onSelect={setCodigoActivo}
          />
          <footer className="border-t border-stone-200 p-4">
            <button
              type="button"
              disabled={revisadas.size === 0 || estaAplicando}
              className="boton-primario w-full justify-center disabled:pointer-events-none disabled:bg-stone-100 disabled:text-stone-400 disabled:[--relieve:var(--color-stone-300)]"
              onClick={aplicar}
            >
              {estaAplicando ? (
                <SpinnerCarga />
              ) : (
                <Database size={16} aria-hidden="true" className="shrink-0" />
              )}
              <TextoAlternado
                esAlternativo={estaAplicando}
                texto={`Actualizar ${revisadas.size} ${revisadas.size === 1 ? "materia" : "materias"}`}
                alternativo="Actualizando…"
              />
            </button>
          </footer>
        </aside>
        <main className="flex min-h-0 min-w-0 flex-1 flex-col pt-6 md:pt-0 md:pl-6">
          {resumen ? (
            <DetalleMateria
              key={resumen.materia.codigo}
              resumen={resumen}
              onElegirAporte={(carrera, indice) =>
                setEstado((actual) => elegirAporte(actual, resumen.materia.codigo, carrera, indice))
              }
              onDecidirGrafias={(grafias, conservada) =>
                setEstado((actual) =>
                  decidirGrafias(actual, resumen.materia.codigo, grafias, conservada)
                )
              }
              onDeshacerGrafias={(grafias) =>
                setEstado((actual) => deshacerGrafias(actual, resumen.materia.codigo, grafias))
              }
              estaPuntuando={(grupo) =>
                puntuacionesEnCurso[clavePuntuacion(resumen.materia.codigo, grupo)] ?? false
              }
              onPuntuar={(grupo) => void puntuarGrupo(resumen.materia, grupo)}
              onDeshacerPuntuacion={(grupo) =>
                setEstado((actual) => deshacerPuntuacionIa(actual, resumen.materia.codigo, grupo))
              }
              onElegir={(nombreSiu, valor) =>
                setEstado((actual) =>
                  elegirDocente(actual, resumen.materia.codigo, nombreSiu, valor)
                )
              }
              onReasignar={(nombreSiu, reasignar) =>
                setEstado((actual) =>
                  marcarReasignacion(actual, resumen.materia.codigo, nombreSiu, reasignar)
                )
              }
              estaGenerando={generacionesEnCurso[resumen.materia.codigo] ?? false}
              onGenerarNombres={(pedido) => void generarNombres(resumen.materia.codigo, pedido)}
              onCambiarNombre={(nombreSiu, nombre) =>
                setEstado((actual) =>
                  editarNombre(actual, resumen.materia.codigo, nombreSiu, nombre)
                )
              }
              onConfirmarNombre={(nombreSiu) =>
                setEstado((actual) => confirmarNombre(actual, resumen.materia.codigo, nombreSiu))
              }
            />
          ) : (
            <p className="text-sm text-stone-600">
              No quedaron materias para revisar en esta ejecución.
            </p>
          )}
        </main>
      </div>
    </div>
  );
}

function clavePuntuacion(codigoMateria: string, grupo: GrupoDocentes) {
  return `${codigoMateria}\n${grupo}`;
}

async function puntuar(
  materia: MateriaConOferta
): Promise<{ probabilidades?: Probabilidades; error?: string }> {
  const pedido = armarPedido(materia);
  if (!pedido) {
    return { probabilidades: {} };
  }
  try {
    const respuesta = await fetch("/api/docentes/puntuar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(pedido)
    });
    const datos = await respuesta.json();
    if (!respuesta.ok) {
      return { error: datos.mensaje ?? `HTTP ${respuesta.status}` };
    }
    return { probabilidades: datos.probabilidades as Probabilidades };
  } catch {
    return { error: "No se pudieron puntuar los candidatos. Se muestran por parecido." };
  }
}

async function pedirNombres(
  pedido: PedidoNombres
): Promise<{ nombres?: Record<string, NombrePropuesto>; error?: string }> {
  try {
    const respuesta = await fetch("/api/docentes/nombres", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(pedido)
    });
    const datos = await respuesta.json();
    if (!respuesta.ok) {
      return { error: datos.mensaje ?? `HTTP ${respuesta.status}` };
    }
    return { nombres: datos.nombres as Record<string, NombrePropuesto> };
  } catch {
    return { error: "No se pudieron generar los nombres." };
  }
}
