import type { Candidato } from "@/lib/docentes";
import { Select } from "@base-ui/react/select";
import { Check, ChevronDown, Link, Plus } from "@withicons/react/line";

/** Valor del selector para un docente del SIU que no está en la base. */
export const DOCENTE_NUEVO = "nuevo";

const CLASES_ITEM =
  "flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-stone-700 outline-none select-none data-disabled:cursor-not-allowed data-disabled:opacity-50 data-highlighted:bg-stone-100 data-highlighted:text-stone-900 data-selected:font-medium data-selected:text-stone-900";

export function SelectorDocente({
  nombreSiu,
  valor,
  vinculado,
  candidatos,
  usados,
  onChange
}: {
  nombreSiu: string;
  valor: string;
  /** Docente al que ya estaba vinculado en una actualización anterior. */
  vinculado?: string;
  candidatos: Candidato[];
  /** Candidatos ya elegidos para otro docente de la materia. */
  usados: Set<string>;
  onChange: (valor: string) => void;
}) {
  const indicador = (
    <Select.ItemIndicator className="ml-auto pl-3 text-fiuba">
      <Check size={14} aria-hidden="true" />
    </Select.ItemIndicator>
  );
  const elegido = candidatos.find((c) => c.codigo === valor);

  return (
    <Select.Root value={valor || null} onValueChange={(nuevo) => onChange(nuevo ?? "")}>
      <Select.Trigger
        aria-label={`Docente de la base para ${nombreSiu}`}
        className={`group boton-secundario max-w-full ${valor ? "" : "text-stone-500"} ${vinculado && valor !== vinculado ? "text-yellow-800" : ""}`}
      >
        <Select.Value placeholder="Elegir docente…">
          {() =>
            valor === DOCENTE_NUEVO ? (
              <span className="flex items-center gap-1.5">
                <Plus size={16} aria-hidden="true" className="shrink-0 text-stone-500" />
                Docente nuevo
              </span>
            ) : elegido ? (
              <span className="flex items-center gap-1.5">
                <Link size={16} aria-hidden="true" className="shrink-0 text-stone-500" />
                {elegido.nombre}
                <span className="font-mono text-stone-500">{elegido.codigoMateria}</span>
              </span>
            ) : (
              "Elegir docente…"
            )
          }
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
              <Select.Item value={DOCENTE_NUEVO} className={CLASES_ITEM}>
                <Plus size={16} aria-hidden="true" className="shrink-0 text-stone-500" />
                <Select.ItemText>Docente nuevo</Select.ItemText>
                {indicador}
              </Select.Item>
              {candidatos.length > 0 && (
                <Select.Group className="mt-1 border-t border-stone-200 pt-1">
                  <Select.GroupLabel className="px-2 pt-1.5 pb-1 rotulo text-stone-500">
                    Es el mismo que
                  </Select.GroupLabel>
                  {candidatos.map((c) => (
                    <Select.Item
                      key={c.codigo}
                      value={c.codigo}
                      disabled={usados.has(c.codigo) && valor !== c.codigo}
                      title={[
                        c.nombreSiu && `SIU viejo: ${c.nombreSiu}`,
                        c.probabilidad === undefined
                          ? `Parecido del nombre: ${Math.round(c.puntaje * 100)}%`
                          : `Probabilidad según la Decisions API: ${Math.round(c.probabilidad * 100)}%`
                      ]
                        .filter(Boolean)
                        .join("\n")}
                      className={CLASES_ITEM}
                    >
                      <Link size={16} aria-hidden="true" className="shrink-0 text-stone-500" />
                      <Select.ItemText>
                        {c.nombre}
                        <span className="ml-1.5 font-mono text-stone-500">{c.codigoMateria}</span>
                      </Select.ItemText>
                      {c.codigo === vinculado && (
                        <span className="rotulo text-stone-500">Vinculado</span>
                      )}
                      <span className="ml-auto pl-3 font-mono text-xs text-stone-500 tabular-nums">
                        {Math.round((c.probabilidad ?? c.puntaje) * 100)}%
                      </span>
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
