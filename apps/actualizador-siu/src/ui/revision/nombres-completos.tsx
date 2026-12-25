import type { NombreGenerado } from "@/model/nombres";
import type { MotivoRevision, NombrePropuesto } from "@/model/revision/nombres-generados";
import type { NombreCompletoPedido } from "@/model/revision/revision";
import type { ReactNode } from "react";
import { Ruler, SpellCheck } from "@withicons/react/duo";
import { Check, ChevronRight, Sparkles } from "@withicons/react/line";
import { Fragment } from "react";
import { TextoAlternado } from "@/ui/shared/texto-alternado";
import { porcentaje } from "./selector-docente";

const CLASES_INPUT =
  "w-40 rounded border border-stone-300 px-2 py-0.5 text-base text-stone-900 placeholder:text-stone-400";

const MOTIVOS: Record<
  MotivoRevision,
  {
    texto: (confianza: number | null) => string;
    indicador: (confianza: number | null) => ReactNode;
  }
> = {
  dudoso: {
    texto: (confianza) =>
      `La IA no está segura del apellido y el nombre (${porcentaje(confianza ?? 0)}).`,
    indicador: (confianza) => (
      <span className="flex shrink-0 items-center gap-1">
        <span className="font-mono text-xs tabular-nums">{porcentaje(confianza ?? 0)}</span>
        <Sparkles size={12} aria-hidden="true" className="text-fiuba" />
      </span>
    )
  },
  "por-regla": {
    texto: () =>
      "La IA no respondió o se contradijo: se tomó el primer apellido y el resto como nombre.",
    indicador: () => <Ruler size={16} aria-hidden="true" className="shrink-0 text-orange-500" />
  },
  "sin-formato": {
    texto: () => "El formato de la IA no llegó o cambió letras: falta revisar los acentos.",
    indicador: () => <SpellCheck size={16} aria-hidden="true" className="shrink-0 text-amber-500" />
  }
};

export function BotonGenerarNombres({
  estaGenerando,
  esCompleto,
  onGenerar
}: {
  estaGenerando: boolean;
  esCompleto: boolean;
  onGenerar: () => void;
}) {
  return (
    <button
      type="button"
      className="boton-ia boton-secundario w-40 justify-center disabled:pointer-events-none disabled:bg-stone-100 disabled:text-stone-400 disabled:[--relieve:var(--color-stone-300)]"
      aria-busy={estaGenerando}
      disabled={estaGenerando || esCompleto}
      onClick={onGenerar}
    >
      <Sparkles size={16} aria-hidden="true" className="shrink-0 text-fiuba" />
      <TextoAlternado
        esAlternativo={estaGenerando}
        texto="Generar con IA"
        alternativo="Generando…"
      />
    </button>
  );
}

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
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1">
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
        <input
          aria-label={`Apellido de ${nombreSiu}`}
          placeholder="Apellido"
          value={nombre.apellidos}
          onChange={(e) => onCambiar({ ...nombre, apellidos: e.target.value })}
          className={CLASES_INPUT}
        />
        <input
          aria-label={`Nombre de ${nombreSiu}`}
          placeholder="Nombre"
          value={nombre.nombres}
          onChange={(e) => onCambiar({ ...nombre, nombres: e.target.value })}
          className={CLASES_INPUT}
        />
      </span>
    </li>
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
      className="boton-secundario bg-amber-50 text-amber-800 [--relieve:var(--color-amber-500)]"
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
