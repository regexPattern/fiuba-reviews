import { Select } from "@base-ui/react/select";
import { Calculator, Check, ChevronDown, Link, Plus, Sparkles, Users } from "@withicons/react/line";
import { razonesCandidato, type Candidato, type DocenteRegistrado } from "@/model/docentes";
import { DOCENTE_NUEVO } from "@/model/revision/puntuacion";

const CLASES_ITEM =
  "flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-stone-700 outline-none select-none data-disabled:cursor-not-allowed data-disabled:opacity-50 data-highlighted:bg-stone-100 data-highlighted:text-stone-900 data-selected:font-medium data-selected:text-stone-900";

/** Devuelve la probabilidad como porcentaje entero, o `null` si la Decisions API no la dio. */
function porcentaje(probabilidad: number | undefined) {
  return probabilidad === undefined ? null : `${Math.round(probabilidad * 100)}%`;
}

/** Muestra el mayor entre el puntaje determinístico y la probabilidad de la IA, con su origen. */
function Porcentaje({ puntaje, probabilidad }: { puntaje?: number; probabilidad?: number }) {
  const esIa = probabilidad !== undefined && (puntaje === undefined || probabilidad > puntaje);
  const valor = esIa ? probabilidad : puntaje;
  if (valor === undefined) return null;
  const Icono = esIa ? Sparkles : Calculator;
  return (
    <span
      className="ml-auto flex shrink-0 items-center gap-1 text-stone-500"
      title={esIa ? "Probabilidad según la IA" : "Puntaje por parecido del nombre"}
    >
      <span className="w-[4ch] text-right font-mono text-xs tabular-nums">{porcentaje(valor)}</span>
      <Icono size={12} aria-hidden="true" className={esIa ? "text-fiuba" : undefined} />
    </span>
  );
}

function IconoRespaldo({ candidato }: { candidato: Candidato }) {
  return candidato.colegas?.length ? (
    <Users size={14} aria-label="Respaldado por la cátedra" className="shrink-0 text-fiuba" />
  ) : null;
}

export function SelectorDocente({
  nombreSiu,
  valor,
  candidatos,
  probabilidadNuevo,
  anterior,
  usados,
  esAlerta = false,
  onChange
}: {
  nombreSiu: string;
  valor: string;
  candidatos: Candidato[];
  /** Probabilidad de que no sea ninguno de los candidatos, si la Decisions API respondió. */
  probabilidadNuevo: number | undefined;
  anterior?: DocenteRegistrado;
  /** Candidatos ya elegidos para otro docente de la materia. */
  usados: Set<string>;
  /** Marca el selector en ámbar para que se revise la elección en el diálogo. */
  esAlerta?: boolean;
  onChange: (valor: string) => void;
}) {
  // El ancho fijo mantiene alineadas las columnas de los ítems sin elegir.
  const indicador = (
    <span className="ml-1 flex w-3.5 shrink-0 justify-end">
      <Select.ItemIndicator className="text-fiuba">
        <Check size={14} aria-hidden="true" />
      </Select.ItemIndicator>
    </span>
  );
  const elegido = candidatos.find((c) => c.codigo === valor);

  return (
    <Select.Root value={valor || null} onValueChange={(nuevo) => onChange(nuevo ?? "")}>
      <Select.Trigger
        aria-label={`Docente de la base para ${nombreSiu}`}
        className={`group boton-secundario w-56 max-w-full justify-between ${valor ? "" : "text-stone-500"} ${esAlerta ? "[--relieve:var(--color-amber-500)]" : ""}`}
      >
        <Select.Value placeholder="Elegir docente…" className="flex min-w-0 flex-1 truncate">
          {() =>
            valor === DOCENTE_NUEVO ? (
              <span className="flex min-w-0 flex-1 items-center gap-1.5">
                <Plus size={16} aria-hidden="true" className="shrink-0 text-stone-500" />
                <span className="truncate">Docente nuevo</span>
                <Porcentaje probabilidad={probabilidadNuevo} />
              </span>
            ) : elegido ? (
              <span className="flex min-w-0 flex-1 items-center gap-1.5" title={elegido.nombre}>
                <Link size={16} aria-hidden="true" className="shrink-0 text-stone-500" />
                <span className="min-w-0 flex-1 truncate text-left">{elegido.nombre}</span>
                <span className="shrink-0 font-mono text-stone-500">{elegido.codigoMateria}</span>
                <Porcentaje puntaje={elegido.puntaje} probabilidad={elegido.probabilidad} />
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
                <Select.ItemText className="min-w-0 flex-1 truncate">Docente nuevo</Select.ItemText>
                <Porcentaje probabilidad={probabilidadNuevo} />
                {indicador}
              </Select.Item>
              {candidatos.length > 0 && (
                <Select.Group className="mt-1 border-t border-stone-200 pt-1">
                  <Select.GroupLabel className="px-2 pt-1.5 pb-1 rotulo text-stone-500">
                    Candidatos por probabilidad
                  </Select.GroupLabel>
                  {candidatos.map((c) => (
                    <Select.Item
                      key={c.codigo}
                      value={c.codigo}
                      disabled={usados.has(c.codigo) && valor !== c.codigo}
                      title={[
                        c.nombreSiu && `SIU viejo: ${c.nombreSiu}`,
                        ...razonesCandidato(c, { nombreSiu, anterior }).map((r) => r.texto),
                        `Probabilidad: ${Math.round(c.puntaje * 100)}%`,
                        c.probabilidad !== undefined &&
                          `Probabilidad según la IA: ${porcentaje(c.probabilidad)}`
                      ]
                        .filter(Boolean)
                        .join("\n")}
                      className={CLASES_ITEM}
                    >
                      <Link size={16} aria-hidden="true" className="shrink-0 text-stone-500" />
                      <Select.ItemText className="min-w-0 flex-1 truncate">
                        {c.nombre}
                      </Select.ItemText>
                      <IconoRespaldo candidato={c} />
                      <span className="ml-3 shrink-0 font-mono text-stone-500">
                        {c.codigoMateria}
                      </span>
                      <Porcentaje puntaje={c.puntaje} probabilidad={c.probabilidad} />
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
