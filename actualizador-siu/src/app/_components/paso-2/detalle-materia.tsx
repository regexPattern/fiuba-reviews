import type { Puntuacion } from "./paso-2";
import type { NombreGenerado } from "@/lib/aplicacion";
import type { Catedra } from "@/lib/ofertas";
import type { Docente } from "@fiuba-reviews/parser-siu";
import type { ReactNode } from "react";
import { Dialog } from "@base-ui/react/dialog";
import {
  AlertTriangle as AlertTriangleDuo,
  BellDot,
  MessageCircleMore
} from "@withicons/react/duo";
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowRight,
  CalendarDays,
  ChevronRight,
  Close,
  Sparkles,
  Undo
} from "@withicons/react/line";
import {
  cambiosDeRol,
  mapearRol,
  motivoRevision,
  ROLES,
  type DocenteEmparejado,
  type MateriaEnRevision,
  type MotivoRevision,
  type Rol
} from "@/lib/docentes";
import { normalizarNombre } from "@/lib/nombres";
import { formatearCuatrimestre, type Resolucion } from "@/lib/ofertas";
import { DOCENTE_NUEVO } from "@/lib/puntuacion";
import { ICONOS_RESOLUCION } from "../iconos-resolucion";
import { Progreso } from "../progreso";
import { TextoAlternado } from "../texto-alternado";
import { ContextoDocentes } from "./contexto-docentes";
import { BotonGenerarNombres, NombresNuevos, type NombreEditable } from "./nombres-nuevos";
import { describirTransferencia, destinoReasignacion, ReasignarDocente } from "./reasignar-docente";
import { SelectorDocente } from "./selector-docente";

const CLASES_PILL = "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm";

const RESOLUCIONES = {
  "oferta-mas-reciente": () => "Oferta más reciente de",
  coincidentes: (n: number) => `Coinciden ${n} carreras`,
  union: (n: number) => `Unión de ${n} carreras`,
  discrepancias: (n: number) => `Unión de ${n} carreras con discrepancias`
} satisfies Record<Resolucion, (carreras: number) => string>;

const MOTIVOS = {
  recortado: "Vinculado con un nombre del SIU recortado",
  "nombre-distinto": "Vinculado con un nombre que no se parece al del SIU",
  "sin-vinculo": "Sin vínculo en la materia"
} satisfies Record<MotivoRevision, string>;

/** Devuelve "Curso 1A" para las comisiones que siguen el formato habitual, o el nombre tal cual. */
function describirComision(nombre: string) {
  const curso = nombre.match(/^curso\s*:?\s*(\d+[a-z]?)\b/i);
  return curso ? `Curso ${curso[1]!.toUpperCase()}` : nombre.trim();
}

/** Devuelve la primera palabra del nombre del SIU, que suele ser el apellido, capitalizada. */
function primerApellido(nombreSiu: string) {
  const palabra = nombreSiu.trim().split(/\s+/)[0] ?? "";
  return palabra.charAt(0) + palabra.slice(1).toLocaleLowerCase("es");
}

function prioridad(rol: Rol | null) {
  return rol ? ROLES.indexOf(rol) : ROLES.length;
}

export function DetalleMateria({
  materia,
  puntuacion,
  onResolverConIa,
  onDeshacerIa,
  elegidos,
  onElegir,
  reasignados,
  onReasignar,
  nombres,
  generacionNombres,
  onGenerarNombres,
  onCambiarNombre
}: {
  materia: MateriaEnRevision;
  puntuacion: Puntuacion | undefined;
  /** No se pasa si no hay docentes nuevos. */
  onResolverConIa: (() => void) | undefined;
  /** No se pasa si no hay una resolución con IA para deshacer. */
  onDeshacerIa: (() => void) | undefined;
  /** Docente de la base o `DOCENTE_NUEVO` elegido para cada nombre del SIU sin registrar. */
  elegidos: Record<string, string>;
  onElegir: (nombreSiu: string, valor: string) => void;
  /** Nombres del SIU cuyo docente elegido recibe lo del vínculo anterior. */
  reasignados: Set<string>;
  onReasignar: (nombreSiu: string, esReasignado: boolean) => void;
  /** Apellido y nombre de los docentes nuevos, por nombre del SIU. */
  nombres: Record<string, NombreEditable>;
  generacionNombres: { estaGenerando: boolean; error?: string };
  onGenerarNombres: (nombresSiu: string[]) => void;
  onCambiarNombre: (nombreSiu: string, nombre: NombreGenerado) => void;
}) {
  const nuevos = materia.docentes.filter((d) => d.estado === "nuevo");
  const vinculados = nuevos.filter((d) => d.anterior);
  const sinVincular = nuevos.filter((d) => !d.anterior);
  const usados = new Set(Object.values(elegidos));
  const altas = nuevos
    .filter((d) => elegidos[d.nombreSiu] === DOCENTE_NUEVO)
    .map((d) => d.nombreSiu);
  const altasConNombre = altas.filter((n) => nombres[n]?.nombre.apellidos.trim());
  const resueltos = materia.docentes.filter(
    (d) => d.estado === "registrado" || elegidos[d.nombreSiu]
  );
  const nombresResueltos = new Set(resueltos.map((d) => normalizarNombre(d.nombreSiu)));
  const catedrasResueltas = new Set(
    materia.catedras.filter((c) =>
      c.docentes.every((d) => nombresResueltos.has(normalizarNombre(d.nombre)))
    )
  );
  const nombresBase = new Map(
    materia.docentes.map((d) => [
      normalizarNombre(d.nombreSiu),
      d.estado === "registrado"
        ? d.docente.nombre
        : (d.candidatos.find((c) => c.codigo === elegidos[d.nombreSiu])?.nombre ??
          (elegidos[d.nombreSiu]
            ? nombres[d.nombreSiu]?.nombre.apellidos.trim() || primerApellido(d.nombreSiu)
            : null))
    ])
  );
  const motivos = new Map(
    nuevos
      .filter((d) => !elegidos[d.nombreSiu])
      .map((d) => [normalizarNombre(d.nombreSiu), motivoRevision(d)])
  );
  const cambios = cambiosDeRol(materia.docentes);
  const IconoResolucion = ICONOS_RESOLUCION[materia.resolucion];
  const describir = RESOLUCIONES[materia.resolucion];
  return (
    // El -mt-5 y el pr-5 dejan lugar dentro del área scrolleable para el resplandor del botón de
    // IA, que si no se recortaría contra el borde. md:-ml-6 compensa el padding del main para que
    // el encabezado llegue al divisor. Es relative para contener a los elementos absolutos de
    // adentro (como los inputs ocultos de los selectores), que si no desbordan hasta el body.
    <div className="relative -mt-5 -ml-1 min-h-0 flex-1 scrollbar-gutter-stable overflow-y-auto overscroll-contain pr-5 pb-8 pl-1 md:-ml-6 md:pl-6">
      {/* El fondo arranca opaco arriba para que el texto que sube se desvanezca en vez de
          cortarse contra el borde superior del blur. */}
      <header className="sticky top-0 z-10 -mr-5 -ml-1 space-y-3 border-b border-stone-200 bg-linear-to-b from-white to-white/75 pt-5 pr-5 pb-4 pl-1 backdrop-blur-xl md:-ml-6 md:pl-6">
        <div className="flex items-start justify-between gap-3">
          <h2 className="flex min-w-0 flex-1 items-baseline gap-3 text-2xl/8 font-medium tracking-tight text-stone-900">
            <span className="shrink-0 font-mono font-normal text-stone-500">{materia.codigo}</span>
            <span className="min-w-0">{materia.nombre}</span>
          </h2>
          {onResolverConIa && (
            <span className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                className="group boton-secundario self-stretch disabled:pointer-events-none disabled:bg-stone-100 disabled:text-stone-400"
                disabled={!onDeshacerIa}
                onClick={onDeshacerIa}
                title="Deshacer la última resolución con IA"
                aria-label="Deshacer la última resolución con IA"
              >
                <Undo
                  size={16}
                  aria-hidden="true"
                  className="shrink-0 text-stone-500 group-disabled:text-stone-400"
                />
              </button>
              <button
                type="button"
                className="boton-ia boton-secundario w-40 justify-center"
                aria-busy={puntuacion?.estado === "cargando"}
                disabled={puntuacion?.estado === "cargando"}
                onClick={onResolverConIa}
              >
                <Sparkles size={16} aria-hidden="true" className="shrink-0 text-fiuba" />
                <TextoAlternado
                  esAlternativo={puntuacion?.estado === "cargando"}
                  texto="Resolver con IA"
                  alternativo="Resolviendo…"
                />
              </button>
            </span>
          )}
        </div>
        <p className="flex flex-wrap items-center gap-2">
          <span className={`${CLASES_PILL} border-stone-200 bg-stone-50 font-mono text-stone-700`}>
            <CalendarDays size={14} aria-hidden="true" className="shrink-0 text-stone-500" />
            {formatearCuatrimestre(materia.cuatrimestre)}
          </span>
          <span
            className={`${CLASES_PILL} border-stone-200 bg-stone-50 text-stone-700`}
            title={materia.carreras.join("\n")}
          >
            <IconoResolucion size={14} aria-hidden="true" className="shrink-0 text-stone-500" />
            {describir(materia.carreras.length)}
            {materia.carreras.length === 1 && <span>{materia.carreras[0]}</span>}
          </span>
        </p>
      </header>

      <div className="space-y-10 pt-6">
        <Seccion
          titulo="Docentes resueltos"
          contador={<Progreso resueltos={resueltos.length} total={materia.docentes.length} />}
        >
          {cambios.length > 0 && (
            <ul className="space-y-3">
              {cambios.map((cambio) => (
                <li key={cambio.nombreSiu} className="flex min-h-[31px] items-center gap-2">
                  <ChevronRight size={14} aria-hidden="true" className="shrink-0 text-stone-400" />
                  <span className="flex min-w-0 flex-wrap items-baseline gap-x-3">
                    <span className="text-base tracking-tight text-stone-900">
                      {cambio.nombreSiu}
                    </span>
                    <span className="flex items-center gap-1.5 text-sm text-stone-500">
                      <span className="sr-only">Cambia de rol: </span>
                      {cambio.anterior}
                      <ArrowRight size={14} aria-label="a" className="shrink-0 text-stone-400" />
                      <span className="text-stone-900">{cambio.actual}</span>
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Seccion>

        {puntuacion?.estado === "error" && (
          <p role="alert" className="text-sm text-yellow-800">
            {puntuacion.mensaje}
          </p>
        )}

        {vinculados.length > 0 && (
          <Seccion
            titulo="Vínculos para revisar"
            contador={
              <Progreso
                resueltos={vinculados.filter((d) => elegidos[d.nombreSiu]).length}
                total={vinculados.length}
              />
            }
          >
            <ListaDocentesNuevos
              docentes={vinculados}
              elegidos={elegidos}
              usados={usados}
              onElegir={onElegir}
              reasignados={reasignados}
              onReasignar={onReasignar}
            />
          </Seccion>
        )}

        {sinVincular.length > 0 && (
          <Seccion
            titulo="Docentes para vincular"
            contador={
              <Progreso
                resueltos={sinVincular.filter((d) => elegidos[d.nombreSiu]).length}
                total={sinVincular.length}
              />
            }
          >
            <ListaDocentesNuevos
              docentes={sinVincular}
              elegidos={elegidos}
              usados={usados}
              onElegir={onElegir}
              reasignados={reasignados}
              onReasignar={onReasignar}
            />
          </Seccion>
        )}

        {altas.length > 0 && (
          <Seccion
            titulo="Docentes nuevos"
            contador={<Progreso resueltos={altasConNombre.length} total={altas.length} />}
            accion={
              <BotonGenerarNombres
                estaGenerando={generacionNombres.estaGenerando}
                esCompleto={altas.every((n) => nombres[n])}
                onGenerar={() => onGenerarNombres(altas.filter((n) => !nombres[n]))}
              />
            }
          >
            <p className="text-sm text-stone-600">
              Se guarda un nombre representativo: el primer apellido y el primer nombre, con las
              partículas o compuestos que correspondan. En el sitio se muestra el apellido.
            </p>
            {generacionNombres.error && (
              <p role="alert" className="text-sm text-yellow-800">
                {generacionNombres.error}
              </p>
            )}
            <NombresNuevos nombresSiu={altas} nombres={nombres} onCambiar={onCambiarNombre} />
          </Seccion>
        )}

        <Seccion
          titulo="Cátedras activas"
          contador={<Progreso resueltos={catedrasResueltas.size} total={materia.catedras.length} />}
        >
          {materia.catedras.length === 0 ? (
            <p className="text-sm text-stone-500">No tiene comisiones de cursada con docentes.</p>
          ) : (
            <ul className="space-y-3">
              {materia.catedras.map((catedra) => (
                <FilaCatedra
                  key={catedra.docentes.map((d) => d.nombre).join("\n")}
                  catedra={catedra}
                  nombresBase={nombresBase}
                  motivos={motivos}
                />
              ))}
            </ul>
          )}
        </Seccion>
      </div>
    </div>
  );
}

function Seccion({
  titulo,
  contador,
  accion,
  children
}: {
  titulo: string;
  contador: ReactNode;
  accion?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 text-xl/8 font-medium tracking-tight text-stone-900">
          {titulo}
          {contador}
        </h3>
        {accion}
      </div>
      {children}
    </section>
  );
}

function FilaCatedra({
  catedra,
  nombresBase,
  motivos
}: {
  catedra: Catedra;
  nombresBase: Map<string, string | null>;
  motivos: Map<string, MotivoRevision>;
}) {
  const cursos = [...new Set(catedra.comisiones.map(describirComision))];
  return (
    <li>
      <div className="flex min-h-[31px] items-center gap-2">
        <ChevronRight size={14} aria-hidden="true" className="shrink-0 text-stone-400" />
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-0.5">
          <NombreCatedra docentes={catedra.docentes} nombresBase={nombresBase} motivos={motivos} />
          <span className="text-sm text-stone-500" title={catedra.comisiones.join("\n")}>
            <ConNumerosMono texto={cursos.join(" · ")} />
          </span>
        </div>
      </div>
    </li>
  );
}

function NombreCatedra({
  docentes,
  nombresBase,
  motivos
}: {
  docentes: Docente[];
  nombresBase: Map<string, string | null>;
  motivos: Map<string, MotivoRevision>;
}) {
  const unicos = docentes
    .filter(
      (docente, i) =>
        docentes.findIndex(
          (d) => normalizarNombre(d.nombre) === normalizarNombre(docente.nombre)
        ) === i
    )
    .map((d) => ({
      ...d,
      rolMapeado: mapearRol(d.rol),
      nombreBase: nombresBase.get(normalizarNombre(d.nombre)) ?? null,
      motivo: MOTIVOS[motivos.get(normalizarNombre(d.nombre)) ?? "sin-vinculo"]
    }))
    .sort((a, b) => prioridad(a.rolMapeado) - prioridad(b.rolMapeado));
  return (
    <h4 className="text-base tracking-tight text-stone-900 uppercase">
      {unicos.map((d, i) => (
        <span key={d.nombre}>
          {i > 0 && "-"}
          {d.nombreBase ?? (
            <span
              className="inline-block rounded border border-dashed border-stone-400 bg-stone-100 px-1 leading-5 text-stone-500"
              title={d.motivo}
            >
              <span className="sr-only">Docente pendiente ({d.motivo}): </span>
              {primerApellido(d.nombre)}
            </span>
          )}
        </span>
      ))}
    </h4>
  );
}

function ConNumerosMono({ texto }: { texto: string }) {
  return texto.split(/(\b\d+[A-Z]?\b)/i).map((parte, i) =>
    i % 2 ? (
      <span key={i} className="font-mono">
        {parte}
      </span>
    ) : (
      parte
    )
  );
}

function ListaDocentesNuevos({
  docentes,
  elegidos,
  usados,
  onElegir,
  reasignados,
  onReasignar
}: {
  docentes: Extract<DocenteEmparejado, { estado: "nuevo" }>[];
  elegidos: Record<string, string>;
  usados: Set<string>;
  onElegir: (nombreSiu: string, valor: string) => void;
  reasignados: Set<string>;
  onReasignar: (nombreSiu: string, esReasignado: boolean) => void;
}) {
  return (
    <ul className="space-y-3">
      {docentes.map((docente) => (
        <FilaDocenteNuevo
          key={docente.nombreSiu}
          docente={docente}
          valor={elegidos[docente.nombreSiu] ?? ""}
          usados={usados}
          onElegir={(valor) => onElegir(docente.nombreSiu, valor)}
          esReasignado={reasignados.has(docente.nombreSiu)}
          onReasignar={(esReasignado) => onReasignar(docente.nombreSiu, esReasignado)}
        />
      ))}
    </ul>
  );
}

function FilaDocenteNuevo({
  docente,
  valor,
  usados,
  onElegir,
  esReasignado,
  onReasignar
}: {
  docente: Extract<DocenteEmparejado, { estado: "nuevo" }>;
  valor: string;
  usados: Set<string>;
  onElegir: (valor: string) => void;
  esReasignado: boolean;
  onReasignar: (esReasignado: boolean) => void;
}) {
  const tieneMenciones = docente.candidatos.some((c) => c.menciones?.length);
  const IconoMensaje = tieneMenciones ? BellDot : MessageCircleMore;
  const destino = destinoReasignacion(docente.anterior, valor, docente.candidatos);
  const esAlerta = destino !== null && !esReasignado;
  const selector = (esEnDialogo: boolean) => (
    <SelectorDocente
      nombreSiu={docente.nombreSiu}
      valor={valor}
      candidatos={docente.candidatos}
      probabilidadNuevo={docente.probabilidadNuevo}
      anterior={docente.anterior}
      usados={usados}
      esAlerta={esAlerta && !esEnDialogo}
      onChange={onElegir}
    />
  );
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <div className="flex min-w-0 items-center gap-2">
        <ChevronRight size={14} aria-hidden="true" className="shrink-0 text-stone-400" />
        <NombreDocente docente={docente} />
      </div>
      <span className="ml-auto flex items-center gap-2">
        {docente.anterior && destino && (
          <Dialog.Root>
            <Dialog.Trigger
              className={`boton transition-colors motion-reduce:transition-none ${esAlerta ? "text-amber-500 hover:text-amber-600 data-popup-open:text-amber-600" : "text-green-700 hover:text-green-800 data-popup-open:text-green-800"}`}
              title={describirTransferencia(docente.anterior, destino)}
              aria-label={`Transferencia del vínculo de ${docente.nombreSiu}${esAlerta ? " (sin confirmar)" : " (resuelta)"}`}
            >
              {esAlerta ? (
                <AlertTriangleDuo size={16} aria-hidden="true" />
              ) : (
                <ArrowLeftRight size={16} aria-hidden="true" />
              )}
            </Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Backdrop className="fixed inset-0 z-40 bg-stone-900/20 transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0 motion-reduce:transition-none" />
              <Dialog.Popup className="fixed top-1/2 left-1/2 z-40 flex max-h-[85vh] w-[min(36rem,calc(100vw-3rem))] -translate-1/2 flex-col relieve bg-white transition-[scale,opacity] duration-150 outline-none data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0 motion-reduce:transition-none">
                <header className="flex items-center gap-3 border-b border-stone-200 p-4">
                  <div className="min-w-0">
                    <p className="rotulo text-stone-500">Transferencia del vínculo</p>
                    <Dialog.Title>
                      <NombreDocente docente={docente} />
                    </Dialog.Title>
                  </div>
                  <Dialog.Close
                    className="ml-auto boton p-1 text-stone-500 hover:text-stone-900"
                    aria-label="Cerrar"
                  >
                    <Close size={18} aria-hidden="true" />
                  </Dialog.Close>
                </header>
                <div className="min-h-0 overflow-y-auto p-4">
                  <ReasignarDocente
                    anterior={docente.anterior}
                    destino={destino}
                    esReasignado={esReasignado}
                    onCambiar={onReasignar}
                  />
                </div>
              </Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        )}
        {docente.candidatos.length > 0 && (
          <Dialog.Root>
            <Dialog.Trigger
              className="boton text-fiuba transition-colors hover:text-fiuba-oscuro data-popup-open:text-fiuba-oscuro motion-reduce:transition-none"
              title="Ver desglose del ranking y comentarios"
              aria-label={`Ranking y contexto de los candidatos para ${docente.nombreSiu}${tieneMenciones ? " (hay comentarios que lo nombran)" : ""}`}
            >
              <IconoMensaje size={16} aria-hidden="true" />
            </Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Backdrop className="fixed inset-0 z-40 bg-stone-900/20 transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0 motion-reduce:transition-none" />
              <Dialog.Popup
                className={`fixed top-1/2 left-1/2 z-40 flex max-h-[85vh] ${docente.candidatos.length > 1 ? "w-[min(64rem,calc(100vw-3rem))]" : "w-[min(44rem,calc(100vw-3rem))]"} -translate-1/2 flex-col relieve bg-white transition-[scale,opacity] duration-150 outline-none data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0 motion-reduce:transition-none`}
              >
                <header className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-stone-200 p-4">
                  <div className="min-w-0">
                    <p className="rotulo text-stone-500">
                      {docente.candidatos.length === 1 ? "Candidato para" : "Candidatos para"}
                    </p>
                    <Dialog.Title>
                      <NombreDocente docente={docente} />
                    </Dialog.Title>
                  </div>
                  <span className="ml-auto flex items-center gap-2">
                    {selector(true)}
                    <Dialog.Close
                      className="boton p-1 text-stone-500 hover:text-stone-900"
                      aria-label="Cerrar"
                    >
                      <Close size={18} aria-hidden="true" />
                    </Dialog.Close>
                  </span>
                </header>
                <div className="min-h-0 overflow-y-auto p-4">
                  <ContextoDocentes
                    nombreSiu={docente.nombreSiu}
                    candidatos={docente.candidatos}
                    anterior={docente.anterior}
                  />
                </div>
              </Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        )}
        {selector(false)}
      </span>
    </li>
  );
}

function NombreDocente({ docente }: { docente: DocenteEmparejado }) {
  const rolesSiu = docente.rolesSiu.join(" · ");
  return (
    <span className="flex min-w-0 items-baseline gap-3">
      <span className="text-base tracking-tight text-stone-900">{docente.nombreSiu}</span>
      {docente.rol ? (
        <span className="text-sm text-stone-500" title={rolesSiu}>
          {docente.rol}
        </span>
      ) : rolesSiu ? (
        <span className="flex items-center gap-1 text-sm text-yellow-800" title="Rol sin mapear">
          <AlertTriangle size={14} aria-hidden="true" className="shrink-0" />
          {rolesSiu}
        </span>
      ) : null}
    </span>
  );
}
