import type { NombreGenerado } from "@/model/nombres";
import type { MotivoRevision, NombrePropuesto } from "@/model/revision/nombres-generados";
import type { NombreCompletoPedido } from "@/model/revision/revision";
import type { ReactNode } from "react";
import { AlertTriangle, Ruler, SpellCheck } from "@withicons/react/duo";
import { Check, ChevronRight, Sparkles } from "@withicons/react/line";
import { Fragment } from "react";
import { porcentaje } from "./selector-docente";

const CLASES_INPUT = "py-0.5 outline-none placeholder:text-stone-400";

const MOTIVOS: Record<
  MotivoRevision,
  {
    texto: (confianza: number | null) => string;
    indicador: (confianza: number | null) => ReactNode;
  }
> = {
  "contradice-regla": {
    texto: () =>
      "Revisá la separación entre apellido y nombre. No coincide con la prevista para esa cantidad de palabras.",
    indicador: () => (
      <AlertTriangle size={16} aria-hidden="true" className="shrink-0 text-red-600" />
    )
  },
  dudoso: {
    texto: (confianza) =>
      `La confianza del modelo al separar el apellido del nombre es del ${porcentaje(confianza ?? 0)}.`,
    indicador: (confianza) => (
      <span className="flex shrink-0 items-center gap-1">
        <span className="font-mono text-xs tabular-nums">{porcentaje(confianza ?? 0)}</span>
        <Sparkles size={12} aria-hidden="true" className="text-fiuba" />
      </span>
    )
  },
  "por-regla": {
    texto: () =>
      "La IA no respondió o dio respuestas incompatibles. Usamos el primer apellido y tomamos el resto como nombre.",
    indicador: () => <Ruler size={16} aria-hidden="true" className="shrink-0 text-orange-500" />
  },
  "sin-formato": {
    texto: () =>
      "La IA no devolvió el nombre con el formato pedido o cambió letras. Revisá los acentos.",
    indicador: () => <SpellCheck size={16} aria-hidden="true" className="shrink-0 text-amber-500" />
  }
};

export function NombresCompletos({
  nombres,
  onCambiar,
  onConfirmar
}: {
  nombres: NombreCompletoPedido[];
  onCambiar: (nombreSiu: string, nombre: NombreGenerado) => void;
  onConfirmar: (nombreSiu: string) => void;
}) {
  return (
    <ul className="space-y-3">
      {nombres.map(({ nombreSiu, propuesto }) => (
        <FilaNombre
          key={nombreSiu}
          nombreSiu={nombreSiu}
          valor={propuesto}
          onCambiar={(nombre) => onCambiar(nombreSiu, nombre)}
          onConfirmar={() => onConfirmar(nombreSiu)}
        />
      ))}
    </ul>
  );
}

function FilaNombre({
  nombreSiu,
  valor,
  onCambiar,
  onConfirmar
}: {
  nombreSiu: string;
  valor: NombreCompletoPedido["propuesto"];
  onCambiar: (nombre: NombreGenerado) => void;
  onConfirmar: () => void;
}) {
  const nombre = valor?.nombre ?? { apellidos: "", nombres: "" };
  const contradiceRegla = valor?.motivos.includes("contradice-regla") ?? false;
  return (
    <li>
      <div className="flex min-h-[31px] flex-wrap items-center gap-x-3 gap-y-1">
        <div className="flex min-w-0 grow basis-48 items-center gap-2">
          <ChevronRight size={14} aria-hidden="true" className="shrink-0 text-stone-400" />
          <span className="text-base tracking-tight text-balance wrap-anywhere text-stone-900 uppercase">
            {nombreSiu}
          </span>
        </div>
        <span className="ml-auto flex items-center gap-2">
          {valor && valor.motivos.length > 0 && (
            <BotonConfirmar nombreSiu={nombreSiu} propuesto={valor} onConfirmar={onConfirmar} />
          )}
          <span
            className={`flex w-82 max-w-full rounded border text-base text-stone-900 transition-colors duration-300 focus-within:border-fiuba motion-reduce:transition-none ${contradiceRegla ? "border-red-500 bg-red-50" : "border-stone-300"}`}
          >
            <input
              aria-label={`Nombre de ${nombreSiu}`}
              placeholder="Nombre"
              autoComplete="off"
              data-1p-ignore
              value={nombre.nombres}
              onChange={(e) => onCambiar({ ...nombre, nombres: e.target.value })}
              className={`${CLASES_INPUT} field-sizing-content max-w-1/2 shrink-0 pr-0.5 pl-2`}
            />
            <input
              aria-label={`Apellido de ${nombreSiu}`}
              placeholder="Apellido"
              autoComplete="off"
              data-1p-ignore
              value={nombre.apellidos}
              onChange={(e) => onCambiar({ ...nombre, apellidos: e.target.value })}
              className={`${CLASES_INPUT} min-w-0 flex-1 pr-2 pl-0.5`}
            />
          </span>
        </span>
      </div>
      <AlternativaPorRegla
        alternativa={valor?.alternativa}
        esVisible={contradiceRegla}
        onUsar={onCambiar}
      />
    </li>
  );
}

function AlternativaPorRegla({
  alternativa,
  esVisible,
  onUsar
}: {
  alternativa: NombreGenerado | undefined;
  esVisible: boolean;
  onUsar: (nombre: NombreGenerado) => void;
}) {
  return (
    <div
      inert={!esVisible}
      className={`-mx-1 grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none ${esVisible ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}
    >
      <div className="min-h-0 overflow-hidden">
        {alternativa && (
          <div className="flex justify-end px-1 pt-1.5 pb-2">
            <button
              type="button"
              className="boton-secundario w-82 max-w-full"
              title="Usar este nombre en lugar del propuesto"
              onClick={() => onUsar(alternativa)}
            >
              <span className="shrink-0 font-normal text-stone-500">Según la regla sería:</span>
              <span className="min-w-0 truncate">
                {alternativa.nombres} {alternativa.apellidos}
              </span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function BotonConfirmar({
  nombreSiu,
  propuesto: { motivos, confianza },
  onConfirmar
}: {
  nombreSiu: string;
  propuesto: NombrePropuesto;
  onConfirmar: () => void;
}) {
  const avisos = motivos.map((motivo) => MOTIVOS[motivo].texto(confianza));
  return (
    <button
      type="button"
      className={`boton-secundario ${motivos.includes("contradice-regla") ? "bg-red-50 text-red-800 [--relieve:var(--color-red-500)]" : "bg-amber-50 text-amber-800 [--relieve:var(--color-amber-500)]"}`}
      title={[...avisos, "Tocá para confirmar el nombre."].join("\n")}
      aria-label={`Confirmar el nombre de ${nombreSiu}. ${avisos.join(" ")}`}
      onClick={onConfirmar}
    >
      {motivos.map((motivo) => (
        <Fragment key={motivo}>{MOTIVOS[motivo].indicador(confianza)}</Fragment>
      ))}
      <Check size={14} aria-hidden="true" className="shrink-0" />
    </button>
  );
}
