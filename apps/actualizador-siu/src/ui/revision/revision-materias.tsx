import type { NombrePropuesto } from "@/model/revision/nombres-generados";
import { AlertCircle, Database } from "@withicons/react/line";
import { useState, useTransition } from "react";
import {
  armarPedido,
  type PedidoPuntuacion,
  type Probabilidades
} from "@/model/revision/puntuacion";
import {
  aplicarNombresPropuestos,
  aplicarPuntuacionIa,
  deshacerPuntuacionIa,
  editarNombre,
  elegirDocente,
  marcarReasignacion,
  materiasEnRevision,
  materiasRevisadas,
  planificarAplicacion,
  resumenMateria,
  type EstadoRevision,
  type MateriaEnRevision
} from "@/model/revision/revision";
import { aplicarRevision } from "@/server/aplicar";
import { Progreso } from "@/ui/shared/progreso";
import { SpinnerCarga } from "@/ui/shared/spinner-carga";
import { TextoAlternado } from "@/ui/shared/texto-alternado";
import { DetalleMateria } from "./detalle-materia";
import { ListaMaterias } from "./lista-materias";

export type Resultado = Extract<Awaited<ReturnType<typeof aplicarRevision>>, { ok: true }>;

export type EstadoOperacion = { enCurso: boolean; error?: string };

export function RevisionMaterias({
  inicial,
  onAplicada
}: {
  inicial: EstadoRevision;
  onAplicada: (resultado: Resultado) => void;
}) {
  const [estado, setEstado] = useState(inicial);
  const [codigoActivo, setCodigoActivo] = useState<string>();
  const [puntuacionesEnCurso, setPuntuacionesEnCurso] = useState<Record<string, EstadoOperacion>>(
    {}
  );
  const [generaciones, setGeneraciones] = useState<Record<string, EstadoOperacion>>({});
  const [error, setError] = useState<string>();
  const [estaAplicando, iniciarAplicacion] = useTransition();

  function generarNombres(codigo: string, nombresSiu: string[]) {
    if (!nombresSiu.length || generaciones[codigo]?.enCurso) {
      return;
    }
    setGeneraciones((actuales) => ({ ...actuales, [codigo]: { enCurso: true } }));
    void pedirNombres(nombresSiu).then((respuesta) => {
      setGeneraciones((actuales) => ({
        ...actuales,
        [codigo]: { enCurso: false, error: respuesta.error }
      }));
      if (respuesta.nombres) {
        setEstado((actual) => aplicarNombresPropuestos(actual, codigo, respuesta.nombres!));
      }
    });
  }

  function aplicar() {
    setError(undefined);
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
          setError(respuesta.error);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
      }
    });
  }

  function resolverConIa(materia: MateriaEnRevision) {
    const { codigo } = materia;
    if (puntuacionesEnCurso[codigo]?.enCurso) {
      return;
    }
    const pedido = armarPedido(materia);
    setPuntuacionesEnCurso((actuales) => ({ ...actuales, [codigo]: { enCurso: true } }));
    const respuesta: Promise<{ probabilidades?: Probabilidades; error?: string }> = pedido
      ? puntuar(pedido)
      : Promise.resolve({ probabilidades: {} });
    void respuesta.then((resultado) => {
      setPuntuacionesEnCurso((actuales) => ({
        ...actuales,
        [codigo]: { enCurso: false, error: resultado.error }
      }));
      if (resultado.probabilidades) {
        setEstado((actual) => aplicarPuntuacionIa(actual, codigo, resultado.probabilidades!));
      }
    });
  }

  function deshacerResolucion(codigo: string) {
    setEstado((actual) => deshacerPuntuacionIa(actual, codigo));
    setPuntuacionesEnCurso((actuales) => {
      const { [codigo]: _, ...resto } = actuales;
      return resto;
    });
  }

  const materias = materiasEnRevision(estado);
  const revisadas = materiasRevisadas(estado);
  const activa = materias.find((m) => m.codigo === codigoActivo) ?? materias[0];
  const resumen = activa ? resumenMateria(estado, activa.codigo) : null;
  const puntuacionIa = activa ? puntuacionesEnCurso[activa.codigo] : undefined;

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
          {resumen ? (
            <DetalleMateria
              key={resumen.materia.codigo}
              resumen={resumen}
              puntuacionIa={puntuacionIa ?? { enCurso: false }}
              onResolverConIa={
                resumen.tienePendientesIa ? () => resolverConIa(resumen.materia) : undefined
              }
              onDeshacerIa={
                resumen.puedeDeshacerIa && !puntuacionIa?.enCurso
                  ? () => deshacerResolucion(resumen.materia.codigo)
                  : undefined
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
              generacionNombres={generaciones[resumen.materia.codigo] ?? { enCurso: false }}
              onGenerarNombres={(nombresSiu) => generarNombres(resumen.materia.codigo, nombresSiu)}
              onCambiarNombre={(nombreSiu, nombre) =>
                setEstado((actual) =>
                  editarNombre(actual, resumen.materia.codigo, nombreSiu, nombre)
                )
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

async function puntuar(
  pedido: PedidoPuntuacion
): Promise<{ probabilidades?: Probabilidades; error?: string }> {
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
  } catch (err) {
    return { error: err instanceof Error ? err.message : String(err) };
  }
}

async function pedirNombres(
  nombresSiu: string[]
): Promise<{ nombres?: Record<string, NombrePropuesto>; error?: string }> {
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
