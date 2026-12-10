import type { NombreGenerado } from "@/model/aplicacion/aplicacion";
import type { MotivoRevision, NombrePropuesto } from "@/model/revision/nombres-generados";
import { HelpCircle, Ruler, SpellCheck } from "@withicons/react/duo";
import { ChevronRight, Sparkles } from "@withicons/react/line";
import { TextoAlternado } from "@/ui/shared/texto-alternado";

/** Apellido y nombre de un docente nuevo, con lo que dijo la IA al proponerlos. */
export type NombreEditable = Pick<NombrePropuesto, "nombre" | "confianza" | "motivos">;

const CLASES_INPUT =
  "w-40 rounded border border-stone-300 px-2 py-0.5 text-base text-stone-900 placeholder:text-stone-400";

const MOTIVOS: Record<
  MotivoRevision,
  { Icono: typeof HelpCircle; color: string; texto: (confianza: number | null) => string }
> = {
  dudoso: {
    Icono: HelpCircle,
    color: "text-amber-500",
    texto: (confianza) =>
      `La IA no está segura del apellido y el nombre (${Math.round((confianza ?? 0) * 100)} %).`
  },
  porRegla: {
    Icono: Ruler,
    color: "text-orange-500",
    texto: () =>
      "La IA no respondió o se contradijo: se tomó el primer apellido y el resto como nombre."
  },
  sinFormato: {
    Icono: SpellCheck,
    color: "text-amber-500",
    texto: () => "El formato de la IA no llegó o cambió letras: falta revisar los acentos."
  }
};

/** Botón para proponer con IA los nombres de los docentes nuevos de una materia. */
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

export function NombresNuevos({
  nombresSiu,
  nombres,
  onCambiar
}: {
  nombresSiu: string[];
  nombres: Record<string, NombreEditable>;
  onCambiar: (nombreSiu: string, nombre: NombreGenerado) => void;
}) {
  return (
    <ul className="space-y-3">
      {nombresSiu.map((nombreSiu) => (
        <FilaNombre
          key={nombreSiu}
          nombreSiu={nombreSiu}
          valor={nombres[nombreSiu]}
          onCambiar={(nombre) => onCambiar(nombreSiu, nombre)}
        />
      ))}
    </ul>
  );
}

function FilaNombre({
  nombreSiu,
  valor,
  onCambiar
}: {
  nombreSiu: string;
  valor: NombreEditable | undefined;
  onCambiar: (nombre: NombreGenerado) => void;
}) {
  const nombre = valor?.nombre ?? { apellidos: "", nombres: "" };
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <div className="flex min-w-0 items-center gap-2">
        <ChevronRight size={14} aria-hidden="true" className="shrink-0 text-stone-400" />
        <span className="text-base tracking-tight text-stone-900">{nombreSiu}</span>
      </div>
      <span className="ml-auto flex items-center gap-2">
        {valor && valor.motivos.length > 0 && (
          <span className="flex items-center gap-1">
            {valor.motivos.map((motivo) => {
              const { Icono, color, texto } = MOTIVOS[motivo];
              return (
                <span key={motivo} title={texto(valor.confianza)} className="cursor-help">
                  <Icono size={16} aria-hidden="true" className={`shrink-0 ${color}`} />
                  <span className="sr-only">{texto(valor.confianza)}</span>
                </span>
              );
            })}
          </span>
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
