import type { MateriaEnRevision } from "@/lib/docentes";
import type { MotivoRevision, NombrePropuesto } from "@/lib/nombres-generados";
import type { Confirmacion } from "@/lib/revision";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  CheckCircle,
  Database,
  HelpCircle,
  Ruler,
  Sparkles,
  SpellCheck
} from "@withicons/react/line";
import { useState, useTransition } from "react";
import { planificarMateria, type NombreGenerado, type PlanMateria } from "@/lib/aplicacion";
import { DOCENTE_NUEVO } from "@/lib/puntuacion";
import { aplicarRevision } from "@/server/aplicacion";
import { Progreso } from "../progreso";
import { SpinnerCarga } from "../spinner-carga";
import { TextoAlternado } from "../texto-alternado";

/** Apellidos y nombres de los docentes nuevos, por nombre del SIU. */
type Nombres = Record<
  string,
  { nombre: NombreGenerado } & Pick<NombrePropuesto, "confianza" | "motivos">
>;
type Resultado = Awaited<ReturnType<typeof aplicarRevision>>;

/** Columnas fijas para que las casillas y los avisos queden alineados entre filas. */
const COLUMNAS = "grid grid-cols-[minmax(0,1fr)_11rem_11rem_3rem] items-center gap-x-3";

const CLASES_DESHABILITADO =
  "disabled:pointer-events-none disabled:bg-stone-100 disabled:text-stone-400 disabled:[--relieve:var(--color-stone-300)]";

export function Paso3({
  materias,
  confirmacion,
  elegidos,
  reasignaciones,
  onVolver
}: {
  materias: MateriaEnRevision[];
  confirmacion: Confirmacion;
  elegidos: Record<string, Record<string, string>>;
  reasignaciones: Record<string, Record<string, string>>;
  onVolver: () => void;
}) {
  const nuevos = docentesNuevos(materias, elegidos);
  const [nombres, setNombres] = useState<Nombres>({});
  const [error, setError] = useState<string>();
  const [estaGenerando, iniciarGeneracion] = useTransition();
  const [estaAplicando, iniciarAplicacion] = useTransition();
  const [resultado, setResultado] = useState<Resultado>();

  if (resultado?.ok) return <Aplicada resultado={resultado} />;

  const conNombre = nuevos.filter(({ nombreSiu }) => nombres[nombreSiu]?.nombre.apellidos.trim());
  const revisables = nuevos.filter(({ nombreSiu }) => nombres[nombreSiu]?.motivos.length).length;

  function generar() {
    const pendientes = nuevos.map((n) => n.nombreSiu).filter((n) => !nombres[n]);
    if (!pendientes.length) return;
    setError(undefined);
    iniciarGeneracion(async () => {
      try {
        const respuesta = await fetch("/api/docentes/nombres", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ nombresSiu: pendientes })
        });
        const datos = await respuesta.json();
        if (!respuesta.ok) throw new Error(datos.mensaje ?? `HTTP ${respuesta.status}`);
        const generados = datos.nombres as Record<string, NombrePropuesto>;
        setNombres((actuales) => ({ ...generados, ...actuales }));
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
      }
    });
  }

  function aplicar() {
    setError(undefined);
    let planes: PlanMateria[];
    try {
      const soloNombres = Object.fromEntries(
        Object.entries(nombres).map(([n, { nombre }]) => [n, nombre])
      );
      planes = materias.map((materia) =>
        planificarMateria(
          materia,
          confirmacion.decisiones.find((d) => d.codigo === materia.codigo),
          elegidos[materia.codigo] ?? {},
          reasignaciones[materia.codigo] ?? {},
          soloNombres
        )
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      return;
    }
    iniciarAplicacion(async () => {
      try {
        const respuesta = await aplicarRevision(planes);
        if (!respuesta.ok) setError(respuesta.error);
        setResultado(respuesta);
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
      }
    });
  }

  return (
    <main className="mx-auto w-full max-w-4xl space-y-6 px-6 pt-8 pb-12">
      <header className="space-y-1">
        <p className="rotulo text-fiuba-oscuro">Paso 3 de 3</p>
        <h1 className="flex flex-wrap items-center gap-2 text-2xl/8 font-medium tracking-tight">
          Nombres de los docentes nuevos
          <Progreso resueltos={conNombre.length} total={nuevos.length} />
        </h1>
        <p className="text-stone-600">
          Se guarda un nombre representativo: el primer apellido y el primer nombre, con las
          partículas o compuestos que correspondan. La Decisions API los elige y la Responses API
          les pone mayúsculas y acentos. En el sitio se muestra el apellido. Se puede corregir
          cualquiera a mano.
        </p>
      </header>

      {nuevos.length === 0 ? (
        <p className="text-sm text-stone-500">No hay docentes nuevos.</p>
      ) : (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              className={`boton-ia boton-secundario ${CLASES_DESHABILITADO}`}
              aria-busy={estaGenerando}
              disabled={estaGenerando || conNombre.length === nuevos.length}
              onClick={generar}
            >
              <Sparkles size={16} aria-hidden="true" className="shrink-0 text-fiuba" />
              <TextoAlternado
                esAlternativo={estaGenerando}
                texto="Generar con IA"
                alternativo="Generando…"
              />
            </button>
            {revisables > 0 && (
              <p className="flex items-center gap-1.5 text-sm text-yellow-800">
                <AlertTriangle size={16} aria-hidden="true" className="shrink-0" />
                {revisables === 1 ? "1 nombre para revisar" : `${revisables} nombres para revisar`}
              </p>
            )}
          </div>
          <div>
            <div
              aria-hidden="true"
              className={`${COLUMNAS} border-b border-stone-200 pb-1 text-sm text-stone-500`}
            >
              <span>Docente del SIU</span>
              <span>Apellido</span>
              <span>Nombre</span>
            </div>
            <ul className="divide-y divide-stone-200">
              {nuevos.map(({ nombreSiu, materias: codigos }) => (
                <FilaNombre
                  key={nombreSiu}
                  nombreSiu={nombreSiu}
                  materias={codigos}
                  valor={nombres[nombreSiu]}
                  onCambiar={(nombre) =>
                    setNombres((actuales) => ({
                      ...actuales,
                      [nombreSiu]: { nombre, confianza: null, motivos: [] }
                    }))
                  }
                />
              ))}
            </ul>
          </div>
        </section>
      )}

      <footer className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-stone-200 pt-6">
        <button type="button" className="boton-secundario" onClick={onVolver}>
          <ArrowLeft size={16} aria-hidden="true" className="shrink-0" />
          Volver al paso 2
        </button>
        <div className="flex min-w-0 flex-wrap items-center justify-end gap-x-4 gap-y-2">
          {error && (
            <p role="alert" className="flex items-start gap-2 text-sm text-red-700">
              <AlertCircle size={18} aria-hidden="true" className="mt-px shrink-0" />
              <span className="min-w-0">{error}</span>
            </p>
          )}
          <button
            type="button"
            disabled={estaAplicando || conNombre.length < nuevos.length}
            className={`boton-primario shrink-0 ${CLASES_DESHABILITADO}`}
            onClick={aplicar}
          >
            {estaAplicando ? (
              <SpinnerCarga />
            ) : (
              <Database size={16} aria-hidden="true" className="shrink-0" />
            )}
            <TextoAlternado
              esAlternativo={estaAplicando}
              texto={`Aplicar ${materias.length} ${materias.length === 1 ? "materia" : "materias"}`}
              alternativo="Aplicando…"
            />
          </button>
        </div>
      </footer>
    </main>
  );
}

/** Devuelve los nombres del SIU elegidos como docentes nuevos, con las materias en que aparecen. */
function docentesNuevos(
  materias: MateriaEnRevision[],
  elegidos: Record<string, Record<string, string>>
) {
  const porNombre = new Map<string, string[]>();
  for (const materia of materias) {
    for (const [nombreSiu, valor] of Object.entries(elegidos[materia.codigo] ?? {})) {
      if (valor !== DOCENTE_NUEVO) continue;
      porNombre.set(nombreSiu, [...(porNombre.get(nombreSiu) ?? []), materia.codigo]);
    }
  }
  return [...porNombre]
    .map(([nombreSiu, materias]) => ({ nombreSiu, materias }))
    .toSorted((a, b) => a.nombreSiu.localeCompare(b.nombreSiu, "es"));
}

const MOTIVOS: Record<
  MotivoRevision,
  { Icono: typeof AlertTriangle; color: string; texto: (confianza: number | null) => string }
> = {
  dudoso: {
    Icono: HelpCircle,
    color: "text-yellow-600",
    texto: (confianza) =>
      `La IA no está segura del apellido y el nombre (${Math.round((confianza ?? 0) * 100)} %).`
  },
  porRegla: {
    Icono: Ruler,
    color: "text-orange-600",
    texto: () =>
      "La IA no respondió o se contradijo: se tomó el primer apellido y el resto como nombre."
  },
  sinFormato: {
    Icono: SpellCheck,
    color: "text-yellow-600",
    texto: () => "El formato de la IA no llegó o cambió letras: falta revisar los acentos."
  }
};

function FilaNombre({
  nombreSiu,
  materias,
  valor,
  onCambiar
}: {
  nombreSiu: string;
  materias: string[];
  valor: Nombres[string] | undefined;
  onCambiar: (nombre: { apellidos: string; nombres: string }) => void;
}) {
  const nombre = valor?.nombre ?? { apellidos: "", nombres: "" };
  return (
    <li className={`${COLUMNAS} py-2`}>
      <p className="truncate text-base text-stone-900" title={`${materias.join(" ")} ${nombreSiu}`}>
        <span className="font-mono text-stone-600">{materias.join(" ")}</span> {nombreSiu}
      </p>
      <input
        aria-label={`Apellido de ${nombreSiu}`}
        value={nombre.apellidos}
        onChange={(e) => onCambiar({ ...nombre, apellidos: e.target.value })}
        className="w-full rounded border border-stone-300 px-2 py-1 text-base text-stone-900"
      />
      <input
        aria-label={`Nombre de ${nombreSiu}`}
        value={nombre.nombres}
        onChange={(e) => onCambiar({ ...nombre, nombres: e.target.value })}
        className="w-full rounded border border-stone-300 px-2 py-1 text-base text-stone-900"
      />
      <div className="flex items-center gap-1.5">
        {valor?.motivos.map((motivo) => {
          const { Icono, color, texto } = MOTIVOS[motivo];
          return (
            <span key={motivo} title={texto(valor.confianza)} className="cursor-help">
              <Icono size={18} aria-hidden="true" className={`shrink-0 ${color}`} />
              <span className="sr-only">{texto(valor.confianza)}</span>
            </span>
          );
        })}
      </div>
    </li>
  );
}

function Aplicada({ resultado }: { resultado: Extract<Resultado, { ok: true }> }) {
  return (
    <main className="mx-auto w-full max-w-4xl space-y-3 px-6 pt-8">
      <h1 className="flex items-center gap-2 text-2xl/8 font-medium tracking-tight">
        <CheckCircle size={22} aria-hidden="true" className="shrink-0 text-fiuba" />
        Revisión aplicada
      </h1>
      <p className="text-stone-600">
        Se actualizaron {resultado.materias} materias: {resultado.catedrasActivadas} cátedras siguen
        activas, {resultado.catedrasCreadas} se crearon y {resultado.catedrasDesactivadas} se
        desactivaron.
      </p>
    </main>
  );
}
