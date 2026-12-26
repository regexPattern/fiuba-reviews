import type { Preparacion } from "@/model/preparacion/preparacion";
import type { Confirmacion, Decision } from "@/model/revision/revision";
import type { ReactNode } from "react";
import { Select } from "@base-ui/react/select";
import { IconChevronRight } from "@tabler/icons-react";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  ChevronDown,
  EyeOff,
  Link,
  Plus
} from "@withicons/react/line";
import { useState } from "react";
import { ResumenPreparacion } from "@/ui/preparacion/resumen-preparacion";
import { Cantidad, Progreso } from "@/ui/shared/progreso";
import { enumerarCarreras } from "./textos";

const ACCIONES = {
  alta: { texto: "Dar de alta", Icono: Plus },
  omitir: { texto: "Omitir esta vez", Icono: EyeOff }
};

const CLASES_DESCARTADO = "text-stone-400 line-through decoration-stone-300 grayscale opacity-80";

export function RevisionCodigos({
  preparacion,
  onConfirm
}: {
  preparacion: Preparacion;
  onConfirm: (confirmacion: Confirmacion) => void;
}) {
  const { sincronizacionCodigos } = preparacion;
  const [decisiones, setDecisiones] = useState<Map<string, Decision>>(new Map());
  const [apartarConflictos, setApartarConflictos] = useState(false);
  const carrerasPorMateria = new Map(preparacion.materias.map((m) => [m.codigo, m.carreras]));
  const carrerasSinPlan = (codigo: string) =>
    (carrerasPorMateria.get(codigo) ?? []).filter((c) => preparacion.carrerasSinPlan.includes(c));
  const vinculadas = new Set(
    [...decisiones.values()].flatMap((d) => (d.accion === "vincular" ? [d.de] : []))
  );
  const pendientes = sincronizacionCodigos.pendientes.filter((m) => !vinculadas.has(m.codigo));
  const conflictos = sincronizacionCodigos.ambiguos.length + sincronizacionCodigos.fallidos.length;
  const faltantes = sincronizacionCodigos.sinRegistrar.length - decisiones.size;
  const estaCompleta = faltantes === 0 && (conflictos === 0 || apartarConflictos);

  function handleDecision(codigo: string, valor: string) {
    const siguiente = new Map(decisiones);
    if (!valor) {
      siguiente.delete(codigo);
    } else if (valor === "alta" || valor === "omitir") {
      siguiente.set(codigo, { codigo, accion: valor });
    } else {
      siguiente.set(codigo, { codigo, accion: "vincular", de: valor });
    }
    setDecisiones(siguiente);
  }

  function handleConfirm() {
    onConfirm({ decisiones: [...decisiones.values()], apartarConflictos });
  }

  return (
    <main>
      <div className="mx-auto max-w-4xl space-y-8 px-6 pb-6">
        <header className="space-y-1 pt-8">
          <p className="rotulo text-fiuba-oscuro">Paso 1 de 2</p>
          <h1 className="text-2xl/8 font-medium tracking-tight">Resumen de la preparación</h1>
          <p className="text-stone-600">
            Revisá qué se encontró en las ofertas del SIU y resolvé los casos que requieren una
            decisión.
          </p>
        </header>
        <ResumenPreparacion
          estadisticas={preparacion.estadisticas}
          soloNombres={preparacion.soloNombres.length}
        />
        <div className="min-w-0 space-y-10">
          <Seccion
            titulo="Materias sin registrar"
            contador={
              <Progreso
                resueltos={decisiones.size}
                total={sincronizacionCodigos.sinRegistrar.length}
              />
            }
            descripcion="Vinculá cada materia con una sin identificar, dala de alta en el plan vigente u omitila por esta vez."
          >
            {sincronizacionCodigos.sinRegistrar.length ? (
              <ul className="space-y-2">
                {sincronizacionCodigos.sinRegistrar.map((m) => {
                  const decision = decisiones.get(m.codigo);
                  const valor =
                    decision?.accion === "vincular" ? decision.de : (decision?.accion ?? "");
                  return (
                    <Fila
                      key={m.codigo}
                      codigo={m.codigo}
                      nombre={m.nombre}
                      problema={describirPlanesFaltantes(carrerasSinPlan(m.codigo))}
                    >
                      <SelectorAccion
                        materia={m.codigo}
                        valor={valor}
                        noIdentificadas={sincronizacionCodigos.pendientes}
                        vinculadas={vinculadas}
                        onChange={(nuevo) => handleDecision(m.codigo, nuevo)}
                      />
                    </Fila>
                  );
                })}
              </ul>
            ) : (
              <Vacio>No hay materias por registrar.</Vacio>
            )}
          </Seccion>

          {conflictos > 0 && (
            <Plegable
              titulo="Conflictos de código"
              contador={
                <Progreso resueltos={apartarConflictos ? conflictos : 0} total={conflictos} />
              }
              descripcion="No se pudo decidir a qué materia sin identificar corresponden, así que sus códigos quedan como están."
              abiertoPorDefecto
            >
              <ul className="space-y-2">
                {sincronizacionCodigos.ambiguos.map((m) => (
                  <Fila key={m.codigo} codigo={m.codigo} nombre={m.nombre}>
                    <p className="flex flex-wrap items-center gap-1.5 text-sm text-amber-800">
                      Coincide con
                      {m.candidatos.map((candidato) => (
                        <span
                          key={candidato}
                          className="rounded-full border-[1.5px] border-amber-200 bg-amber-50 px-2 py-px font-mono"
                        >
                          {candidato}
                        </span>
                      ))}
                    </p>
                  </Fila>
                ))}
                {sincronizacionCodigos.fallidos.map((c) => (
                  <Fila key={c.a} codigo={`${c.de} → ${c.a}`} nombre={c.nombre}>
                    <p className="text-sm text-red-700">{c.error}</p>
                  </Fila>
                ))}
              </ul>
              <Casilla
                checked={apartarConflictos}
                onChange={setApartarConflictos}
                texto="Apartar estos casos del paso 2 sin cambiar sus códigos."
              />
            </Plegable>
          )}

          {pendientes.length > 0 && (
            <Seccion
              titulo="Materias todavía sin identificar"
              contador={<Cantidad valor={pendientes.length} />}
              descripcion="Estas materias conservan su código provisorio."
            >
              <ul className="flex flex-wrap gap-2">
                {pendientes.map((m) => (
                  <li key={m.codigo} className="max-w-full">
                    <Materia codigo={m.codigo} nombre={m.nombre} descartada />
                  </li>
                ))}
              </ul>
            </Seccion>
          )}
        </div>
        <footer className="flex flex-wrap items-center justify-end gap-x-4 gap-y-2 border-t border-stone-200 pt-6">
          <div aria-live="polite" className="min-w-0">
            {!estaCompleta && (
              <p className="flex items-start gap-2 text-sm text-stone-500">
                <AlertTriangle size={18} aria-hidden="true" className="mt-px shrink-0" />
                {faltantes > 0 ? (
                  <span>
                    Faltan decidir <span className="font-mono tabular-nums">{faltantes}</span>{" "}
                    {faltantes === 1 ? "materia" : "materias"}.
                  </span>
                ) : (
                  "Falta apartar los conflictos de código."
                )}
              </p>
            )}
          </div>
          <button
            type="button"
            disabled={!estaCompleta}
            className="boton-primario shrink-0 disabled:pointer-events-none disabled:bg-stone-100 disabled:text-stone-400 disabled:[--relieve:var(--color-stone-300)]"
            onClick={handleConfirm}
          >
            Pasar al paso 2
            <ArrowRight size={16} aria-hidden="true" className="shrink-0" />
          </button>
        </footer>
      </div>
    </main>
  );
}

function describirPlanesFaltantes(carreras: string[]) {
  if (carreras.length === 0) {
    return undefined;
  }
  const lista = enumerarCarreras(carreras);
  return carreras.length === 1
    ? `No encontramos el plan vigente de ${lista}. Si la das de alta, no va a quedar en ese plan.`
    : `No encontramos los planes vigentes de ${lista}. Si la das de alta, no va a quedar en esos planes.`;
}

function Seccion({
  titulo,
  contador,
  descripcion,
  children
}: {
  titulo: string;
  contador: ReactNode;
  descripcion: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-3">
      <header className="space-y-1">
        <h2 className="flex flex-wrap items-center gap-2 text-xl/8 font-medium tracking-tight text-stone-900">
          {titulo}
          {contador}
        </h2>
        <p className="text-stone-600">{descripcion}</p>
      </header>
      {children}
    </section>
  );
}

function Plegable({
  titulo,
  contador,
  descripcion,
  abiertoPorDefecto = false,
  children
}: {
  titulo: string;
  contador: ReactNode;
  descripcion: string;
  abiertoPorDefecto?: boolean;
  children: ReactNode;
}) {
  const [abierto, setAbierto] = useState(abiertoPorDefecto);

  return (
    <section>
      <details
        open={abierto}
        onToggle={(e) => setAbierto(e.currentTarget.open)}
        className="group/seccion"
      >
        <summary className="flex w-fit cursor-pointer list-none flex-wrap items-center gap-2 text-xl/8 font-medium tracking-tight text-stone-900">
          {titulo}
          {contador}
          <IconChevronRight
            size={16}
            aria-hidden
            className="shrink-0 text-stone-400 group-open/seccion:rotate-90 motion-safe:transition-transform"
          />
        </summary>
        <div className="space-y-3 pt-2">
          <p className="text-stone-600">{descripcion}</p>
          {children}
        </div>
      </details>
    </section>
  );
}

function Fila({
  codigo,
  nombre,
  problema,
  children
}: {
  codigo: string;
  nombre: string;
  problema?: string;
  children?: ReactNode;
}) {
  return (
    <li className="flex min-h-7.75 flex-wrap items-center gap-x-3 gap-y-1">
      <Materia codigo={codigo} nombre={nombre} />
      {children && <span className="ml-auto flex items-center gap-2">{children}</span>}
      {problema && (
        <p className="flex w-full items-start gap-1.5 text-sm text-amber-800">
          <AlertTriangle size={14} aria-hidden="true" className="mt-[3px] shrink-0" />
          {problema}
        </p>
      )}
    </li>
  );
}

function Materia({
  codigo,
  nombre,
  descartada
}: {
  codigo: string;
  nombre: string;
  descartada?: boolean;
}) {
  return (
    <span
      className={`inline-flex max-w-full items-center gap-2 rounded-full border border-stone-200 bg-stone-50 px-3 py-1 text-sm ${descartada ? CLASES_DESCARTADO : "text-stone-700"}`}
    >
      <span className="shrink-0 font-mono">{codigo}</span>
      <span className="min-w-0 border-l border-stone-300 pl-2">{nombre}</span>
    </span>
  );
}

function Casilla({
  checked,
  onChange,
  texto
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  texto: string;
}) {
  return (
    <label className="flex w-fit cursor-pointer items-start gap-2.5 text-sm text-stone-700">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 size-4 shrink-0 accent-fiuba"
      />
      {texto}
    </label>
  );
}

function Vacio({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-center gap-2 rounded-md border-[1.5px] border-dashed border-stone-200 p-3 text-sm text-stone-500">
      <Check size={18} aria-hidden="true" className="shrink-0" />
      {children}
    </p>
  );
}

function SelectorAccion({
  materia,
  valor,
  noIdentificadas,
  vinculadas,
  onChange
}: {
  materia: string;
  valor: string;
  noIdentificadas: { codigo: string; nombre: string }[];
  vinculadas: Set<string>;
  onChange: (valor: string) => void;
}) {
  const clasesItem =
    "flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-stone-700 outline-none select-none data-disabled:cursor-not-allowed data-disabled:opacity-50 data-highlighted:bg-stone-100 data-highlighted:text-stone-900 data-selected:font-medium data-selected:text-stone-900";
  const indicador = (
    <Select.ItemIndicator className="ml-auto pl-3 text-fiuba">
      <Check size={14} aria-hidden="true" />
    </Select.ItemIndicator>
  );

  return (
    <Select.Root value={valor || null} onValueChange={(nuevo) => onChange(nuevo ?? "")}>
      <Select.Trigger
        aria-label={`Acción para ${materia}`}
        className={`group boton-secundario max-w-full ${valor ? "" : "text-stone-500"}`}
      >
        <Select.Value placeholder="Elegir acción…">
          {(actual: string | null) => <EtiquetaAccion valor={actual ?? ""} />}
        </Select.Value>
        <ChevronDown
          size={14}
          aria-hidden="true"
          className="shrink-0 text-stone-400 transition-transform duration-150 group-data-popup-open:rotate-180 motion-reduce:transition-none"
        />
      </Select.Trigger>
      <Select.Portal>
        <Select.Positioner
          side="bottom"
          align="end"
          sideOffset={6}
          alignItemWithTrigger={false}
          className="z-50"
        >
          <Select.Popup className="max-h-(--available-height) min-w-(--anchor-width) origin-(--transform-origin) overflow-y-auto relieve bg-white p-1 text-sm transition-[transform,opacity] duration-150 outline-none data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0 motion-reduce:transition-none">
            <Select.List>
              {Object.entries(ACCIONES).map(([accion, { texto, Icono }]) => (
                <Select.Item key={accion} value={accion} className={clasesItem}>
                  <Icono size={16} aria-hidden="true" className="shrink-0 text-stone-500" />
                  <Select.ItemText>{texto}</Select.ItemText>
                  {indicador}
                </Select.Item>
              ))}
              {noIdentificadas.length > 0 && (
                <Select.Group className="mt-1 border-t border-stone-200 pt-1">
                  <Select.GroupLabel className="px-2 pt-1.5 pb-1 rotulo text-stone-500">
                    Vincular con materia sin identificar
                  </Select.GroupLabel>
                  {noIdentificadas.map((p) => (
                    <Select.Item
                      key={p.codigo}
                      value={p.codigo}
                      disabled={vinculadas.has(p.codigo) && valor !== p.codigo}
                      className={clasesItem}
                    >
                      <Link size={16} aria-hidden="true" className="shrink-0 text-stone-500" />
                      <Select.ItemText>
                        <span className="font-mono">{p.codigo}</span> · {p.nombre}
                      </Select.ItemText>
                      {indicador}
                    </Select.Item>
                  ))}
                </Select.Group>
              )}
            </Select.List>
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  );
}

function EtiquetaAccion({ valor }: { valor: string }) {
  if (!valor) {
    return "Elegir acción…";
  }
  if (valor === "alta" || valor === "omitir") {
    const { texto, Icono } = ACCIONES[valor];
    return (
      <span className="flex items-center gap-1.5">
        <Icono size={16} aria-hidden="true" className="shrink-0 text-stone-500" />
        {texto}
      </span>
    );
  }
  return (
    <span className="flex items-center gap-1.5">
      <Link size={16} aria-hidden="true" className="shrink-0 text-stone-500" />
      Vincular con <span className="font-mono">{valor}</span>
    </span>
  );
}
