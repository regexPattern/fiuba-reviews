import type { MateriaEnRevision } from "@/lib/docentes";
import { ArrowRight } from "@withicons/react/line";
import { useEffect, useState } from "react";
import { filtrarReasignaciones, restaurarElegidos } from "@/lib/progreso";
import {
  aplicarProbabilidades,
  armarPedido,
  type PedidoPuntuacion,
  type Probabilidades
} from "@/lib/puntuacion";
import { Progreso } from "../progreso";
import { cargarProgreso, guardarProgreso } from "../revision-guardada";
import { DetalleMateria } from "./detalle-materia";
import { ListaMaterias } from "./lista-materias";

export function Paso2({
  materias,
  onContinuar
}: {
  materias: MateriaEnRevision[];
  onContinuar: (revision: {
    elegidos: Record<string, Record<string, string>>;
    reasignaciones: Record<string, Record<string, string>>;
  }) => void;
}) {
  const [codigoActivo, setCodigoActivo] = useState<string>();
  const [elegidos, setElegidos] = useState<Record<string, Record<string, string>>>(() =>
    restaurarElegidos(materias, cargarProgreso().elegidos)
  );
  const [reasignacionesMarcadas, setReasignaciones] = useState(
    () => cargarProgreso().reasignaciones
  );
  const reasignaciones = filtrarReasignaciones(elegidos, reasignacionesMarcadas);
  const [puntuaciones, setPuntuaciones] = useState<Record<string, Puntuacion>>(() => {
    const { probabilidades } = cargarProgreso();
    return Object.fromEntries(
      materias.flatMap(({ codigo }) =>
        probabilidades[codigo]
          ? [[codigo, { estado: "lista", probabilidades: probabilidades[codigo] }]]
          : []
      )
    );
  });
  /** Estado de cada materia antes de su última resolución con IA, para poder deshacerla. */
  const [previos, setPrevios] = useState<
    Record<
      string,
      { elegidos: Record<string, string> | undefined; puntuacion: Puntuacion | undefined }
    >
  >({});

  useEffect(() => {
    guardarProgreso({
      elegidos,
      reasignaciones: filtrarReasignaciones(elegidos, reasignacionesMarcadas),
      probabilidades: Object.fromEntries(
        Object.entries(puntuaciones).flatMap(([codigo, p]) =>
          p.estado === "lista" ? [[codigo, p.probabilidades]] : []
        )
      )
    });
  }, [elegidos, reasignacionesMarcadas, puntuaciones]);

  function resolverConIa(materia: MateriaEnRevision) {
    const { codigo } = materia;
    if (puntuaciones[codigo]?.estado === "cargando") return;
    const pedido = armarPedido(materia);
    const previo = { elegidos: elegidos[codigo], puntuacion: puntuaciones[codigo] };
    setPuntuaciones((actuales) => ({ ...actuales, [codigo]: { estado: "cargando" } }));
    const respuesta: Promise<Puntuacion> = pedido
      ? puntuar(pedido)
      : Promise.resolve({ estado: "lista", probabilidades: {} });
    void respuesta.then((puntuacion) => {
      setPuntuaciones((actuales) => ({ ...actuales, [codigo]: puntuacion }));
      if (puntuacion.estado !== "lista") return;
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
    if (!previo) return;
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
        m.docentes.every((d) => d.estado === "registrado" || elegidos[m.codigo]?.[d.nombreSiu])
      )
      .map((m) => m.codigo)
  );
  const puntuacion = activa ? puntuaciones[activa.codigo] : undefined;
  return (
    <div className="mx-auto flex min-h-0 w-full max-w-6xl flex-1 flex-col space-y-1 px-6 pt-8">
      <p className="rotulo text-fiuba-oscuro">Paso 2 de 3</p>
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
          <footer className="border-t border-stone-200 py-4 pr-6">
            <button
              type="button"
              disabled={revisadas.size < materias.length}
              className="boton-primario w-full justify-center disabled:pointer-events-none disabled:bg-stone-100 disabled:text-stone-400 disabled:[--relieve:var(--color-stone-300)]"
              onClick={() => onContinuar({ elegidos, reasignaciones })}
            >
              Pasar al paso 3
              <ArrowRight size={16} aria-hidden="true" className="shrink-0" />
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
    if (!respuesta.ok)
      return { estado: "error", mensaje: datos.mensaje ?? `HTTP ${respuesta.status}` };
    return { estado: "lista", probabilidades: datos.probabilidades };
  } catch (err) {
    return { estado: "error", mensaje: err instanceof Error ? err.message : String(err) };
  }
}
