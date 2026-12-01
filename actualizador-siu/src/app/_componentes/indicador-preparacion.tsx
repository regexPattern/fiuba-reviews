import type { EstadoPreparacion } from "./preparacion";
import type { Resolucion } from "@/lib/ofertas";
import type { Etapa } from "@/lib/preparacion";
import { IconChevronRight, IconCircle, IconCircleDashed, IconCircleX } from "@tabler/icons-react";
import {
  AlertTriangle,
  CheckCircle,
  Clock,
  Code,
  CopyCheck,
  GitMerge,
  Cpu,
  Factory,
  FlaskConical,
  Fuel,
  GraduationCap,
  HardHat,
  Settings
} from "@withicons/react/line";

const ICONOS_POR_CARRERA = new Map([
  ["Ingeniería Civil", HardHat],
  ["Ingeniería Electrónica", Cpu],
  ["Ingeniería en Informática", Code],
  ["Ingeniería Industrial", Factory],
  ["Ingeniería Mecánica", Settings],
  ["Ingeniería Química", FlaskConical],
  ["Ingeniería en Petróleo", Fuel]
]);

const ESTRATEGIAS = {
  "oferta-mas-reciente": { titulo: "Oferta más reciente", Icono: Clock },
  coincidentes: { titulo: "Ofertas coincidentes", Icono: CopyCheck },
  union: { titulo: "Unión de ofertas", Icono: GitMerge },
  discrepancias: { titulo: "Unión con discrepancias", Icono: AlertTriangle }
} satisfies Record<Resolucion, { titulo: string; Icono: typeof Clock }>;

const TITULOS: Record<Etapa, string> = {
  lectura: "Búsqueda de ofertas recibidas",
  parseo: "Extracción de materias y comisiones de las ofertas",
  unificacion: "Unificación de materias y agrupación de cátedras",
  provisorias: "Búsqueda de materias provisorias sin oferta",
  "sin-registrar": "Detección de materias de la oferta sin vincular",
  codigos: "Sincronización de códigos de materias"
};

export function IndicadorPreparacion({ estado }: { estado: EstadoPreparacion }) {
  return (
    <section aria-label="Pasos de preparación">
      <ol className="list-none">
        {Object.entries(TITULOS).map(([etapa, titulo]) => {
          const paso = estado.actividad.find((paso) => paso.etapa === etapa);
          const estaCompleto = paso?.estado === "completo";
          const enProceso = paso?.estado === "en-curso" && estado.tipo === "cargando";
          const estaInterrumpido = paso?.estado === "en-curso" && estado.tipo === "error";
          const Icono = estaCompleto
            ? CheckCircle
            : enProceso
              ? IconCircleDashed
              : estaInterrumpido
                ? IconCircleX
                : IconCircle;
          const color = estaCompleto
            ? "text-green-700"
            : estaInterrumpido
              ? "text-red-700"
              : "text-stone-500";
          const estadoPaso = estaCompleto
            ? "Completado"
            : enProceso
              ? "En curso"
              : estaInterrumpido
                ? "Interrumpido"
                : "Pendiente";
          const grupos = paso?.desglose?.filter(({ items }) => items.length > 0) ?? [];
          const encabezado = (
            <span aria-live="polite" className="min-w-0">
              <span className="sr-only">{estadoPaso}: </span>
              <span
                className={
                  estaCompleto
                    ? "motion-safe:inline-block motion-safe:animate-[entrada-paso_240ms_ease-out]"
                    : enProceso
                      ? "texto-en-progreso"
                      : undefined
                }
              >
                {estaCompleto
                  ? paso.mensaje.split(/(\d+)/).map((parte, i) =>
                      i % 2 === 0 ? (
                        parte
                      ) : (
                        <span key={i} className="font-mono tabular-nums">
                          {parte}
                        </span>
                      )
                    )
                  : titulo}
              </span>
            </span>
          );

          return (
            <li
              key={etapa}
              className={`group flex gap-2.5 motion-safe:transition-colors motion-safe:duration-[240ms] ${color}`}
            >
              <span aria-hidden="true" className="flex w-5 shrink-0 flex-col items-center">
                <Icono
                  size={20}
                  className={
                    estaCompleto
                      ? "shrink-0 motion-safe:animate-[entrada-paso_240ms_ease-out]"
                      : enProceso
                        ? "shrink-0 text-fiuba motion-safe:animate-spin motion-safe:[animation-duration:2.5s]"
                        : "shrink-0"
                  }
                />
                <span className="my-0.5 w-px flex-1 bg-stone-300 group-last:hidden" />
              </span>
              <div className="min-w-0 flex-1 pb-5 text-base/5 group-last:pb-0">
                {estaCompleto &&
                (paso.ofertas?.length || paso.estrategias?.length || grupos.length) ? (
                  <details className="group/desglose">
                    <summary className="flex cursor-pointer list-none items-start gap-2 pr-1">
                      {encabezado}
                      <IconChevronRight
                        size={16}
                        aria-hidden
                        className="mt-0.5 shrink-0 group-open/desglose:rotate-90 motion-safe:transition-transform"
                      />
                    </summary>
                    <div className="space-y-2 pt-2 pl-0.5 text-sm text-stone-600 motion-safe:animate-[entrada-paso_240ms_ease-out]">
                      {paso.ofertas?.length ? (
                        <ul
                          aria-label={
                            etapa === "lectura"
                              ? "Ofertas encontradas"
                              : "Materias y comisiones por oferta"
                          }
                          className="flex list-none flex-wrap gap-2"
                        >
                          {paso.ofertas.map((oferta, i) => {
                            const IconoCarrera =
                              ICONOS_POR_CARRERA.get(oferta.carrera) ?? GraduationCap;
                            return (
                              <li
                                key={i}
                                className="inline-flex max-w-full flex-wrap items-center gap-x-2 gap-y-1 rounded-full border border-stone-200 bg-stone-50 px-3 py-1 text-sm text-stone-700"
                              >
                                <span className="inline-flex min-w-0 items-center gap-2">
                                  <IconoCarrera size={16} aria-hidden className="shrink-0" />
                                  <span>{oferta.carrera}</span>
                                </span>
                                {"cuatrimestre" in oferta ? (
                                  <span className="shrink-0 border-l border-stone-300 pl-2 font-mono tabular-nums">
                                    {oferta.cuatrimestre}
                                  </span>
                                ) : (
                                  <span className="inline-flex flex-wrap items-center gap-2">
                                    <span className="border-l border-stone-300 pl-2">
                                      <span className="font-mono tabular-nums">
                                        {oferta.materias}
                                      </span>{" "}
                                      {oferta.materias === 1 ? "materia" : "materias"}
                                    </span>
                                    <span className="border-l border-stone-300 pl-2">
                                      <span className="font-mono tabular-nums">
                                        {oferta.comisiones}
                                      </span>{" "}
                                      {oferta.comisiones === 1 ? "comisión" : "comisiones"}
                                    </span>
                                  </span>
                                )}
                              </li>
                            );
                          })}
                        </ul>
                      ) : null}
                      {paso.estrategias?.length ? (
                        <ul
                          aria-label="Estadísticas por estrategia"
                          className="flex list-none flex-wrap gap-2"
                        >
                          {paso.estrategias.map(({ resolucion, materias, catedras }) => {
                            const { titulo, Icono } = ESTRATEGIAS[resolucion];
                            return (
                              <li
                                key={resolucion}
                                className="inline-flex max-w-full flex-wrap items-center gap-x-2 gap-y-1 rounded-full border border-stone-200 bg-stone-50 px-3 py-1 text-sm text-stone-700"
                              >
                                <span className="inline-flex items-center gap-2">
                                  <Icono size={16} aria-hidden className="shrink-0" />
                                  {titulo}
                                </span>
                                <span className="border-l border-stone-300 pl-2">
                                  <span className="font-mono tabular-nums">{materias}</span>{" "}
                                  {materias === 1 ? "materia" : "materias"}
                                </span>
                                <span className="border-l border-stone-300 pl-2">
                                  <span className="font-mono tabular-nums">{catedras}</span>{" "}
                                  {catedras === 1 ? "cátedra" : "cátedras"}
                                </span>
                              </li>
                            );
                          })}
                        </ul>
                      ) : null}
                      {grupos.map(({ titulo, items }) => (
                        <div key={titulo ?? etapa} className="space-y-1">
                          {titulo && <p className="text-stone-700">{titulo}</p>}
                          <ul className="flex list-none flex-wrap gap-2">
                            {items.map((item, i) => (
                              <li
                                key={i}
                                className="inline-flex max-w-full items-center gap-2 rounded-full border border-stone-200 bg-stone-50 px-3 py-1 text-sm text-stone-700"
                              >
                                {item}
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  </details>
                ) : (
                  encabezado
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
