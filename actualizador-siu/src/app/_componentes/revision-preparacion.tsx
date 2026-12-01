import type { MateriaListada } from "@/lib/ofertas";
import type { ResumenPreparacion } from "@/lib/preparacion";
import type { Confirmacion, Decision } from "@/lib/revision";
import type { ReactNode } from "react";
import { Select } from "@base-ui/react/select";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Check,
  ChevronDown,
  CircleCheckBig,
  EyeOff,
  Link,
  Plus
} from "@withicons/react/line";
import { useState } from "react";

const ACCIONES = {
  alta: { texto: "Dar de alta", Icono: Plus },
  omitir: { texto: "Omitir esta vez", Icono: EyeOff }
};

export function RevisionPreparacion({
  resumen,
  onConfirm
}: {
  resumen: ResumenPreparacion;
  onConfirm: (materias: MateriaListada[]) => void;
}) {
  const { codigos } = resumen;
  const [decisiones, setDecisiones] = useState<Map<string, Decision>>(new Map());
  const [apartarConflictos, setApartarConflictos] = useState(false);
  const [estaGuardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const vinculadas = new Set(
    [...decisiones.values()].flatMap((d) => (d.accion === "vincular" ? [d.de] : []))
  );
  const pendientes = codigos.pendientes.filter((m) => !vinculadas.has(m.codigo));
  const conflictos = codigos.ambiguos.length + codigos.fallidos.length;
  const faltantes = codigos.sinRegistrar.length - decisiones.size;
  const estaCompleta = !faltantes && (!conflictos || apartarConflictos);

  function handleDecision(codigo: string, valor: string) {
    const siguiente = new Map(decisiones);
    if (!valor) siguiente.delete(codigo);
    else if (valor === "alta" || valor === "omitir")
      siguiente.set(codigo, { codigo, accion: valor });
    else siguiente.set(codigo, { codigo, accion: "vincular", de: valor });
    setDecisiones(siguiente);
  }

  async function handleConfirm() {
    if (!estaCompleta || estaGuardando) return;
    setGuardando(true);
    setError("");
    try {
      const body: Confirmacion = {
        revision: resumen.revision,
        decisiones: [...decisiones.values()],
        apartarConflictos
      };
      const respuesta = await fetch("/api/preparacion/confirmar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });
      const datos = await respuesta.json();
      if (!respuesta.ok) throw new Error(datos.mensaje ?? `HTTP ${respuesta.status}`);
      onConfirm(datos.materias);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setGuardando(false);
    }
  }

  return (
    <fieldset disabled={estaGuardando} className="min-w-0 space-y-8">
      <Seccion
        titulo="Materias sin registrar"
        cantidad={codigos.sinRegistrar.length}
        descripcion="Vincular reemplaza el código provisorio en la base. Dar de alta crea la materia en el plan vigente de sus carreras. Omitir la deja fuera de esta ejecución."
      >
        {codigos.sinRegistrar.length ? (
          <div className="space-y-3">
            <ul className="space-y-2">
              {codigos.sinRegistrar.map((m) => {
                const decision = decisiones.get(m.codigo);
                const valor =
                  decision?.accion === "vincular" ? decision.de : (decision?.accion ?? "");
                return (
                  <li key={m.codigo} className="flex flex-wrap items-center gap-2">
                    <Materia codigo={m.codigo} nombre={m.nombre} />
                    <SelectorAccion
                      materia={m.codigo}
                      valor={valor}
                      provisorias={codigos.pendientes}
                      vinculadas={vinculadas}
                      onChange={(nuevo) => handleDecision(m.codigo, nuevo)}
                    />
                  </li>
                );
              })}
            </ul>
          </div>
        ) : (
          <Vacio>No hay materias por registrar.</Vacio>
        )}
      </Seccion>

      {conflictos > 0 && (
        <Seccion
          titulo="Conflictos de código"
          cantidad={conflictos}
          descripcion="No se pudo decidir a qué materia provisoria corresponden, así que sus códigos quedan como están."
        >
          <div className="space-y-3">
            <ul className="space-y-3">
              {codigos.ambiguos.map((m) => (
                <li key={m.codigo} className="space-y-1.5">
                  <Materia codigo={m.codigo} nombre={m.nombre} />
                  <p className="flex flex-wrap items-center gap-1.5 text-sm text-amber-800">
                    Coincide con
                    {m.candidatos.map((candidato) => (
                      <span
                        key={candidato}
                        className="rounded-full border-[1.5px] border-amber-200 bg-amber-50 px-2 py-px font-mono text-sm"
                      >
                        {candidato}
                      </span>
                    ))}
                  </p>
                </li>
              ))}
              {codigos.fallidos.map((c) => (
                <li key={c.a} className="space-y-1.5">
                  <Materia codigo={`${c.de} → ${c.a}`} nombre={c.nombre} />
                  <p className="text-sm text-red-700">{c.error}</p>
                </li>
              ))}
            </ul>
            <Casilla
              checked={apartarConflictos}
              onChange={setApartarConflictos}
              texto="Apartar estos casos del paso 2 sin cambiar sus códigos."
            />
          </div>
        </Seccion>
      )}

      <Seccion
        titulo="Provisorias sin oferta"
        cantidad={pendientes.length}
        descripcion="Materias provisorias de los planes vigentes que ninguna materia de la oferta reclama. Quedan sin cambios."
      >
        {pendientes.length ? (
          <ul className="flex flex-wrap gap-2">
            {pendientes.map((m) => (
              <li key={m.codigo} className="max-w-full">
                <Materia codigo={m.codigo} nombre={m.nombre} />
              </li>
            ))}
          </ul>
        ) : (
          <Vacio>No quedan provisorias sin oferta.</Vacio>
        )}
      </Seccion>

      <div className="flex flex-col gap-3 border-t border-stone-200 pt-4 sm:flex-row sm:items-start sm:justify-between">
        <div aria-live="polite" className="min-w-0 flex-1 sm:pt-[5.5px]">
          {error ? (
            <p role="alert" className="flex items-start gap-2 text-sm text-red-700">
              <AlertCircle size={18} aria-hidden="true" className="mt-px shrink-0" />
              <span className="min-w-0">
                {error}{" "}
                <button
                  type="button"
                  className="cursor-pointer underline"
                  onClick={() => window.location.reload()}
                >
                  Volver a preparar
                </button>
              </span>
            </p>
          ) : estaCompleta ? (
            <p className="flex items-start gap-2 text-sm text-emerald-700">
              <CircleCheckBig size={18} aria-hidden="true" className="mt-px shrink-0" />
              Todo revisado.
            </p>
          ) : (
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
          disabled={!estaCompleta || estaGuardando}
          className="boton-primario self-end disabled:pointer-events-none disabled:bg-stone-100 disabled:text-stone-400 disabled:[--relieve:var(--color-stone-300)] sm:self-start"
          onClick={handleConfirm}
        >
          {estaGuardando ? "Confirmando…" : "Pasar al paso 2"}
          <ArrowRight size={16} aria-hidden="true" className="shrink-0" />
        </button>
      </div>
    </fieldset>
  );
}

function Seccion({
  titulo,
  cantidad,
  descripcion,
  children
}: {
  titulo: string;
  cantidad: number;
  descripcion: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-3">
      <header className="space-y-1">
        <h2 className="flex items-center gap-2 text-xl/8 font-medium tracking-tight text-stone-900">
          {titulo}
          <span className="flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full border-[1.5px] border-stone-300 px-1.5 font-mono text-xs font-normal tracking-normal text-stone-600 tabular-nums">
            {cantidad}
          </span>
        </h2>
        <p className="text-sm text-stone-600">{descripcion}</p>
      </header>
      {children}
    </section>
  );
}

function Materia({ codigo, nombre }: { codigo: string; nombre: string }) {
  return (
    <span className="inline-flex max-w-full items-center gap-2 rounded-full border border-stone-200 bg-stone-50 px-3 py-1 text-sm text-stone-700">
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
  provisorias,
  vinculadas,
  onChange
}: {
  materia: string;
  valor: string;
  provisorias: { codigo: string; nombre: string }[];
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
              {provisorias.length > 0 && (
                <Select.Group className="mt-1 border-t border-stone-200 pt-1">
                  <Select.GroupLabel className="px-2 pt-1.5 pb-1 rotulo text-stone-500">
                    Vincular con provisoria
                  </Select.GroupLabel>
                  {provisorias.map((p) => (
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
  if (!valor) return "Elegir acción…";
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
