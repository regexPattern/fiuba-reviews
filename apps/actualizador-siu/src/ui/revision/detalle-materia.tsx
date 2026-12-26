import type { DocenteEmparejado, MotivoRevision } from "@/model/docentes";
import type { NombreGenerado } from "@/model/nombres";
import type { PedidoNombres } from "@/model/revision/nombres-generados";
import type {
  CatedraEnRevision,
  DocentePendiente,
  GrupoDocentes,
  IntegranteCatedra,
  MateriaConOferta,
  ResumenMateria
} from "@/model/revision/revision";
import type { ComponentProps, ReactNode } from "react";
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
  Plus,
  Undo
} from "@withicons/react/line";
import { formatearCuatrimestre, type Resolucion } from "@/model/ofertas";
import { armarPedidoNombres } from "@/model/revision/revision";
import { ICONOS_RESOLUCION } from "@/ui/shared/iconos-resolucion";
import { Progreso } from "@/ui/shared/progreso";
import { BotonIa } from "./boton-ia";
import { ContextoDocentes } from "./contexto-docentes";
import { NombresCompletos } from "./nombres-completos";
import { describirTransferencia, ReasignarDocente } from "./reasignar-docente";
import { SelectorDocente } from "./selector-docente";

const CLASES_PILL = "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm";

const RESOLUCIONES = {
  unica: () => "Oferta más reciente de",
  iguales: (n: number) => `Iguales en ${n} carreras`,
  union: (n: number) => `Unión de ${n} carreras`,
  conflicto: (n: number) => `Unión de ${n} carreras con conflictos`
} satisfies Record<Resolucion, (carreras: number) => string>;

const MOTIVOS = {
  recortado: "Vinculado con un nombre del SIU recortado",
  "nombre-distinto": "Vinculado con un nombre que no se parece al del SIU",
  "sin-vinculo": "Sin vínculo en la materia"
} satisfies Record<MotivoRevision, string>;

function describirComision(nombre: string) {
  const curso = nombre.match(/^curso\s*:?\s*(\d+[a-z]?)\b/i);
  return curso ? `Curso ${curso[1]!.toUpperCase()}` : nombre.trim();
}

export function DetalleMateria({
  resumen,
  estaPuntuando,
  onPuntuar,
  onDeshacerPuntuacion,
  onElegir,
  onReasignar,
  estaGenerando,
  onGenerarNombres,
  onCambiarNombre,
  onConfirmarNombre
}: {
  resumen: ResumenMateria;
  estaPuntuando: (grupo: GrupoDocentes) => boolean;
  onPuntuar: (grupo: GrupoDocentes) => void;
  onDeshacerPuntuacion: (grupo: GrupoDocentes) => void;
  onElegir: (nombreSiu: string, valor: string) => void;
  onReasignar: (nombreSiu: string, esReasignado: boolean) => void;
  estaGenerando: boolean;
  onGenerarNombres: (pedido: PedidoNombres) => void;
  onCambiarNombre: (nombreSiu: string, nombre: NombreGenerado) => void;
  onConfirmarNombre: (nombreSiu: string) => void;
}) {
  const { materia, nombresCompletos } = resumen;
  const pedidoNombres = armarPedidoNombres(nombresCompletos);
  return (
    <div className="relative -mt-5 -ml-1 min-h-0 flex-1 scrollbar-gutter-stable overflow-y-auto overscroll-contain pr-5 pb-8 pl-1 md:-ml-6 md:pl-6">
      <header className="sticky top-0 z-10 -mr-5 -ml-1 space-y-3 border-b border-stone-200 bg-linear-to-b from-white to-white/75 pt-5 pr-5 pb-4 pl-1 backdrop-blur-xl md:-ml-6 md:pl-6">
        <h2 className="flex items-baseline gap-3 text-2xl/8 font-medium tracking-tight text-stone-900">
          <span className="shrink-0 font-mono font-normal text-stone-500">{materia.codigo}</span>
          <span className="min-w-0">{materia.nombre}</span>
        </h2>
        {materia.tipo === "solo-nombres" ? (
          <p className="flex items-start gap-2 rounded-md border-[1.5px] border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
            <AlertTriangle size={18} aria-hidden="true" className="mt-px shrink-0" />
            No está en ninguna oferta. Solo falta completar los nombres de sus docentes.
          </p>
        ) : (
          <EtiquetasOferta materia={materia} />
        )}
      </header>

      <div className="space-y-10 pt-6">
        <Seccion
          titulo="Docentes resueltos"
          contador={<Progreso resueltos={resumen.resueltos} total={resumen.totalDocentes} />}
        >
          {resumen.cambiosDeRol.length > 0 && (
            <ul className="space-y-3">
              {resumen.cambiosDeRol.map((cambio) => (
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

        {resumen.vinculados.length > 0 && (
          <Seccion
            titulo="Vínculos para revisar"
            contador={
              <Progreso resueltos={resumen.vinculadosElegidos} total={resumen.vinculados.length} />
            }
            accion={
              <AccionesPuntuacion
                texto="Revisar con IA"
                textoEnCurso="Revisando…"
                title="Revisar los vínculos sin elegir"
                titleDeshacer="Deshacer la última revisión de vínculos con IA"
                estaEnCurso={estaPuntuando("vinculados")}
                estaCompleto={resumen.vinculadosElegidos === resumen.vinculados.length}
                puedeDeshacer={resumen.puedeDeshacerIa.vinculados}
                onPuntuar={() => onPuntuar("vinculados")}
                onDeshacer={() => onDeshacerPuntuacion("vinculados")}
              />
            }
          >
            <ListaDocentesNuevos
              docentes={resumen.vinculados}
              usados={resumen.usados}
              onElegir={onElegir}
              onReasignar={onReasignar}
            />
          </Seccion>
        )}

        {resumen.sinVincular.length > 0 && (
          <Seccion
            titulo="Docentes para vincular"
            contador={
              <Progreso
                resueltos={resumen.sinVincularElegidos}
                total={resumen.sinVincular.length}
              />
            }
            accion={
              <AccionesPuntuacion
                texto="Vincular con IA"
                textoEnCurso="Vinculando…"
                title="Vincular a los docentes sin elegir"
                titleDeshacer="Deshacer la última vinculación con IA"
                estaEnCurso={estaPuntuando("sinVincular")}
                estaCompleto={resumen.sinVincularElegidos === resumen.sinVincular.length}
                puedeDeshacer={resumen.puedeDeshacerIa.sinVincular}
                onPuntuar={() => onPuntuar("sinVincular")}
                onDeshacer={() => onDeshacerPuntuacion("sinVincular")}
              />
            }
          >
            <ListaDocentesNuevos
              docentes={resumen.sinVincular}
              usados={resumen.usados}
              onElegir={onElegir}
              onReasignar={onReasignar}
            />
          </Seccion>
        )}

        {nombresCompletos.length > 0 && (
          <Seccion
            titulo="Nombres completos"
            contador={
              <Progreso
                resueltos={nombresCompletos.filter((n) => n.estaCompleto).length}
                total={nombresCompletos.length}
              />
            }
            accion={
              <BotonIa
                texto="Generar con IA"
                textoEnCurso="Generando…"
                title="Generar los nombres completos que faltan"
                estaEnCurso={estaGenerando}
                estaCompleto={pedidoNombres.nombresSiu.length === 0}
                onClick={() => onGenerarNombres(pedidoNombres)}
              />
            }
          >
            <NombresCompletos
              nombres={nombresCompletos}
              onCambiar={onCambiarNombre}
              onConfirmar={onConfirmarNombre}
            />
          </Seccion>
        )}

        {materia.tipo === "con-oferta" && (
          <Seccion
            titulo="Cátedras activas"
            contador={
              <Progreso resueltos={resumen.catedrasResueltas} total={resumen.catedras.length} />
            }
          >
            {resumen.catedras.length === 0 ? (
              <p className="text-sm text-stone-500">No tiene comisiones de cursada con docentes.</p>
            ) : (
              <ul className="space-y-3">
                {resumen.catedras.map((catedra) => (
                  <FilaCatedra
                    key={catedra.integrantes.map((i) => i.nombreSiu).join("\n")}
                    catedra={catedra}
                  />
                ))}
              </ul>
            )}
          </Seccion>
        )}
      </div>
    </div>
  );
}

function EtiquetasOferta({ materia }: { materia: MateriaConOferta }) {
  const IconoResolucion = ICONOS_RESOLUCION[materia.resolucion];
  const describir = RESOLUCIONES[materia.resolucion];
  return (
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
  );
}

function AccionesPuntuacion({
  titleDeshacer,
  puedeDeshacer,
  onPuntuar,
  onDeshacer,
  ...boton
}: Omit<ComponentProps<typeof BotonIa>, "onClick"> & {
  titleDeshacer: string;
  puedeDeshacer: boolean;
  onPuntuar: () => void;
  onDeshacer: () => void;
}) {
  return (
    <span className="flex shrink-0 items-center gap-2">
      <button
        type="button"
        className="group boton-secundario self-stretch disabled:pointer-events-none disabled:bg-stone-100 disabled:text-stone-400"
        disabled={!puedeDeshacer || boton.estaEnCurso}
        onClick={onDeshacer}
        title={titleDeshacer}
        aria-label={titleDeshacer}
      >
        <Undo
          size={16}
          aria-hidden="true"
          className="shrink-0 text-stone-500 group-disabled:text-stone-400"
        />
      </button>
      <BotonIa {...boton} onClick={onPuntuar} />
    </span>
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

function FilaCatedra({ catedra }: { catedra: CatedraEnRevision }) {
  const cursos = [...new Set(catedra.comisiones.map(describirComision))];
  return (
    <li className="flex min-h-[31px] items-start gap-2 pt-1">
      <ChevronRight size={14} aria-hidden="true" className="mt-[5px] shrink-0 text-stone-400" />
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-0.5 wrap-anywhere">
        <NombreCatedra integrantes={catedra.integrantes} />
        <span className="text-sm text-stone-500" title={catedra.comisiones.join("\n")}>
          <ConNumerosMono texto={cursos.join(" · ")} />
        </span>
      </div>
      {catedra.esNueva && (
        <span className="flex shrink-0 items-center gap-1 text-sm/6 whitespace-nowrap text-stone-500">
          <Plus size={14} aria-hidden="true" className="text-fiuba" />
          Nueva
        </span>
      )}
    </li>
  );
}

function NombreCatedra({ integrantes }: { integrantes: IntegranteCatedra[] }) {
  return (
    <h4 className="text-base tracking-tight text-stone-900 uppercase">
      {integrantes.map((d, i) => {
        const motivo = MOTIVOS[d.motivo ?? "sin-vinculo"];
        return (
          <span key={d.nombreSiu}>
            {i > 0 && "-"}
            {d.pendiente ? (
              <span
                className="inline-block rounded border border-dashed border-stone-400 bg-stone-100 px-1 leading-5 text-stone-500"
                title={motivo}
              >
                <span className="sr-only">Docente pendiente ({motivo}): </span>
                {d.nombreCorto}
              </span>
            ) : (
              d.nombreCorto
            )}
          </span>
        );
      })}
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
  usados,
  onElegir,
  onReasignar
}: {
  docentes: DocentePendiente[];
  usados: Set<string>;
  onElegir: (nombreSiu: string, valor: string) => void;
  onReasignar: (nombreSiu: string, esReasignado: boolean) => void;
}) {
  return (
    <ul className="space-y-3">
      {docentes.map((pendiente) => (
        <FilaDocenteNuevo
          key={pendiente.docente.nombreSiu}
          pendiente={pendiente}
          usados={usados}
          onElegir={(valor) => onElegir(pendiente.docente.nombreSiu, valor)}
          onReasignar={(esReasignado) => onReasignar(pendiente.docente.nombreSiu, esReasignado)}
        />
      ))}
    </ul>
  );
}

function FilaDocenteNuevo({
  pendiente,
  usados,
  onElegir,
  onReasignar
}: {
  pendiente: DocentePendiente;
  usados: Set<string>;
  onElegir: (valor: string) => void;
  onReasignar: (esReasignado: boolean) => void;
}) {
  const { docente, elegido: valor, transferencia } = pendiente;
  const tieneMenciones = docente.candidatos.some((c) => c.menciones?.length);
  const IconoMensaje = tieneMenciones ? BellDot : MessageCircleMore;
  const esAlerta = transferencia !== null && !transferencia.reasignar;
  const selector = (esEnDialogo: boolean) => (
    <SelectorDocente
      nombreSiu={docente.nombreSiu}
      valor={valor}
      candidatos={docente.candidatos}
      probabilidadNuevo={docente.probabilidadNuevo}
      anterior={docente.anterior}
      motivo={docente.motivo}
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
        {transferencia && (
          <Dialog.Root>
            <Dialog.Trigger
              className={`boton transition-colors motion-reduce:transition-none ${esAlerta ? "text-amber-500 hover:text-amber-600 data-popup-open:text-amber-600" : "text-green-700 hover:text-green-800 data-popup-open:text-green-800"}`}
              title={describirTransferencia(transferencia)}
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
                  <ReasignarDocente transferencia={transferencia} onCambiar={onReasignar} />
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
                    motivo={docente.motivo}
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
