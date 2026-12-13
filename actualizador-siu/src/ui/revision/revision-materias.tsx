import type { NombreEditable } from "./nombres-nuevos";
import type { MateriaEnRevision } from "@/model/docentes";
import type { NombrePropuesto } from "@/model/revision/nombres-generados";
import type { Confirmacion } from "@/model/revision/revision";
import { AlertCircle, Database } from "@withicons/react/line";
import { useState, useTransition } from "react";
import { planificarMateria, type PlanificacionMateria } from "@/model/aplicacion/aplicacion";
import {
  aplicarProbabilidades,
  armarPedido,
  DOCENTE_NUEVO,
  type PedidoPuntuacion,
  type Probabilidades
} from "@/model/revision/puntuacion";
import { filtrarReasignaciones } from "@/model/revision/reasignacion";
import { aplicarRevision } from "@/server/aplicar";
import { Progreso } from "@/ui/shared/progreso";
import { SpinnerCarga } from "@/ui/shared/spinner-carga";
import { TextoAlternado } from "@/ui/shared/texto-alternado";
import { DetalleMateria } from "./detalle-materia";
import { ListaMaterias } from "./lista-materias";

export type Resultado = Extract<Awaited<ReturnType<typeof aplicarRevision>>, { ok: true }>;

export function RevisionMaterias({
  materias,
  confirmacion,
  onAplicada
}: {
  materias: MateriaEnRevision[];
  confirmacion: Confirmacion;
  onAplicada: (resultado: Resultado) => void;
}) {
  const [codigoActivo, setCodigoActivo] = useState<string>();
  const [elegidos, setElegidos] = useState<Record<string, Record<string, string>>>({});
  const [reasignacionesMarcadas, setReasignaciones] = useState<
    Record<string, Record<string, string>>
  >({});
  const reasignaciones = filtrarReasignaciones(elegidos, reasignacionesMarcadas);
  const [puntuaciones, setPuntuaciones] = useState<Record<string, Puntuacion>>({});
  const [previos, setPrevios] = useState<
    Record<
      string,
      { elegidos: Record<string, string> | undefined; puntuacion: Puntuacion | undefined }
    >
  >({});

  const [nombres, setNombres] = useState<Record<string, Record<string, NombreEditable>>>({});
  const [generaciones, setGeneraciones] = useState<
    Record<string, { estaGenerando: boolean; error?: string }>
  >({});
  const [error, setError] = useState<string>();
  const [estaAplicando, iniciarAplicacion] = useTransition();

  function generarNombres(codigo: string, nombresSiu: string[]) {
    if (!nombresSiu.length || generaciones[codigo]?.estaGenerando) {
      return;
    }
    setGeneraciones((actuales) => ({ ...actuales, [codigo]: { estaGenerando: true } }));
    void pedirNombres(nombresSiu).then((respuesta) => {
      setGeneraciones((actuales) => ({
        ...actuales,
        [codigo]: { estaGenerando: false, error: respuesta.error }
      }));
      if (!respuesta.nombres) {
        return;
      }
      setNombres((actuales) => ({
        ...actuales,
        [codigo]: { ...respuesta.nombres, ...actuales[codigo] }
      }));
    });
  }

  function aplicar() {
    setError(undefined);
    let planificaciones: PlanificacionMateria[];
    try {
      planificaciones = materias
        .filter((m) => revisadas.has(m.codigo))
        .map((materia) =>
          planificarMateria(
            materia,
            confirmacion.decisiones.find((d) => d.codigo === materia.codigo),
            elegidos[materia.codigo] ?? {},
            reasignaciones[materia.codigo] ?? {},
            Object.fromEntries(
              Object.entries(nombres[materia.codigo] ?? {}).map(([n, { nombre }]) => [n, nombre])
            )
          )
        );
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      return;
    }
    iniciarAplicacion(async () => {
      try {
        const respuesta = await aplicarRevision(planificaciones);
        if (respuesta.ok) {
          onAplicada(respuesta);
        } else {
          setError(respuesta.error);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
      }
    });
  }

  function resolverConIa(materia: MateriaEnRevision) {
    const { codigo } = materia;
    if (puntuaciones[codigo]?.estado === "cargando") {
      return;
    }
    const pedido = armarPedido(materia);
    const previo = { elegidos: elegidos[codigo], puntuacion: puntuaciones[codigo] };
    setPuntuaciones((actuales) => ({ ...actuales, [codigo]: { estado: "cargando" } }));
    const respuesta: Promise<Puntuacion> = pedido
      ? puntuar(pedido)
      : Promise.resolve({ estado: "lista", probabilidades: {} });
    void respuesta.then((puntuacion) => {
      setPuntuaciones((actuales) => ({ ...actuales, [codigo]: puntuacion }));
      if (puntuacion.estado !== "lista") {
        return;
      }
      setPrevios((actuales) => ({ ...actuales, [codigo]: previo }));
      setElegidos((actuales) => {
        const selecciones = actuales[codigo] ?? {};
        const { preseleccionados } = aplicarProbabilidades(
          codigo,
          materia.docentes,
          puntuacion.probabilidades,
          selecciones
        );
        return { ...actuales, [codigo]: { ...preseleccionados, ...selecciones } };
      });
    });
  }

  function deshacerResolucion(codigo: string) {
    const previo = previos[codigo];
    if (!previo) {
      return;
    }
    const restaurar = <T,>(actuales: Record<string, T>, valor: T | undefined) => {
      const { [codigo]: _, ...resto } = actuales;
      return valor === undefined ? resto : { ...resto, [codigo]: valor };
    };
    setElegidos((actuales) => restaurar(actuales, previo.elegidos));
    setPuntuaciones((actuales) => restaurar(actuales, previo.puntuacion));
    setPrevios((actuales) => restaurar(actuales, undefined));
  }

  const activa = materias.find((m) => m.codigo === codigoActivo) ?? materias[0];
  const revisadas = new Set(
    materias
      .filter((m) =>
        m.docentes.every((d) => {
          if (d.estado === "registrado") {
            return true;
          }
          const valor = elegidos[m.codigo]?.[d.nombreSiu];
          if (valor !== DOCENTE_NUEVO) {
            return !!valor;
          }
          return !!nombres[m.codigo]?.[d.nombreSiu]?.nombre.apellidos.trim();
        })
      )
      .map((m) => m.codigo)
  );
  const puntuacion = activa ? puntuaciones[activa.codigo] : undefined;
  return (
    <div className="mx-auto flex min-h-0 w-full max-w-6xl flex-1 flex-col space-y-1 px-6 pt-8">
      <p className="rotulo text-fiuba-oscuro">Paso 2 de 2</p>
      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <aside className="flex max-h-[45%] min-h-0 shrink-0 flex-col border-b border-stone-200 md:max-h-none md:w-80 md:border-r md:border-b-0">
          <header className="space-y-1 pr-6 pb-4">
            <h1 className="flex flex-wrap items-center gap-2 text-xl/8 font-medium tracking-tight">
              Materias resueltas
              <Progreso resueltos={revisadas.size} total={materias.length} />
            </h1>
            <p className="text-sm text-stone-600">
              Revisá cómo quedaron agrupadas las cátedras y a qué docentes de la base corresponden.
            </p>
          </header>
          <ListaMaterias
            materias={materias}
            codigoActivo={activa?.codigo}
            revisadas={revisadas}
            onSelect={setCodigoActivo}
          />
          <footer className="space-y-2 border-t border-stone-200 py-4 pr-6">
            {revisadas.size > 0 && revisadas.size < materias.length && (
              <p className="text-sm text-stone-500">
                Solo se aplican las materias resueltas; las demás quedan como están.
              </p>
            )}
            {error && (
              <p role="alert" className="flex items-start gap-2 text-sm text-red-700">
                <AlertCircle size={18} aria-hidden="true" className="mt-px shrink-0" />
                <span className="min-w-0">{error}</span>
              </p>
            )}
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
                texto={`Aplicar ${revisadas.size} ${revisadas.size === 1 ? "materia" : "materias"}`}
                alternativo="Aplicando…"
              />
            </button>
          </footer>
        </aside>
        <main className="flex min-h-0 min-w-0 flex-1 flex-col pt-6 md:pt-0 md:pl-6">
          {activa ? (
            <DetalleMateria
              key={activa.codigo}
              materia={{
                ...activa,
                docentes: aplicarProbabilidades(
                  activa.codigo,
                  activa.docentes,
                  puntuacion?.estado === "lista" ? puntuacion.probabilidades : null
                ).docentes
              }}
              puntuacion={puntuacion}
              onResolverConIa={
                activa.docentes.some((d) => d.estado === "nuevo")
                  ? () => resolverConIa(activa)
                  : undefined
              }
              onDeshacerIa={
                previos[activa.codigo] && puntuacion?.estado !== "cargando"
                  ? () => deshacerResolucion(activa.codigo)
                  : undefined
              }
              elegidos={elegidos[activa.codigo] ?? {}}
              onElegir={(nombreSiu, valor) =>
                setElegidos((actuales) => {
                  const { [nombreSiu]: _, ...resto } = actuales[activa.codigo] ?? {};
                  return {
                    ...actuales,
                    [activa.codigo]: valor ? { ...resto, [nombreSiu]: valor } : resto
                  };
                })
              }
              reasignados={new Set(Object.keys(reasignaciones[activa.codigo] ?? {}))}
              onReasignar={(nombreSiu, esReasignado) =>
                setReasignaciones((actuales) => {
                  const { [nombreSiu]: _, ...resto } =
                    filtrarReasignaciones(elegidos, actuales)[activa.codigo] ?? {};
                  const valor = elegidos[activa.codigo]?.[nombreSiu];
                  return {
                    ...actuales,
                    [activa.codigo]:
                      esReasignado && valor ? { ...resto, [nombreSiu]: valor } : resto
                  };
                })
              }
              nombres={nombres[activa.codigo] ?? {}}
              generacionNombres={generaciones[activa.codigo] ?? { estaGenerando: false }}
              onGenerarNombres={(nombresSiu) => generarNombres(activa.codigo, nombresSiu)}
              onCambiarNombre={(nombreSiu, nombre) =>
                setNombres((actuales) => ({
                  ...actuales,
                  [activa.codigo]: {
                    ...actuales[activa.codigo],
                    [nombreSiu]: { nombre, confianza: null, motivos: [] }
                  }
                }))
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

export type Puntuacion =
  | { estado: "cargando" }
  | { estado: "lista"; probabilidades: Probabilidades }
  | { estado: "error"; mensaje: string };

async function puntuar(pedido: PedidoPuntuacion): Promise<Puntuacion> {
  try {
    const respuesta = await fetch("/api/docentes/puntuar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(pedido)
    });
    const datos = await respuesta.json();
    if (!respuesta.ok) {
      return { estado: "error", mensaje: datos.mensaje ?? `HTTP ${respuesta.status}` };
    }
    return { estado: "lista", probabilidades: datos.probabilidades };
  } catch (err) {
    return { estado: "error", mensaje: err instanceof Error ? err.message : String(err) };
  }
}

async function pedirNombres(
  nombresSiu: string[]
): Promise<{ nombres?: Record<string, NombreEditable>; error?: string }> {
  try {
    const respuesta = await fetch("/api/docentes/nombres", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nombresSiu })
    });
    const datos = await respuesta.json();
    if (!respuesta.ok) {
      return { error: datos.mensaje ?? `HTTP ${respuesta.status}` };
    }
    return { nombres: datos.nombres as Record<string, NombrePropuesto> };
  } catch (err) {
    return { error: err instanceof Error ? err.message : String(err) };
  }
}
