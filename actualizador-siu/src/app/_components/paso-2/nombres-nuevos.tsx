import type { NombreGenerado } from "@/lib/aplicacion";
import type { MotivoRevision, NombrePropuesto } from "@/lib/nombres-generados";
import { AlertTriangle, HelpCircle, Ruler, Sparkles, SpellCheck } from "@withicons/react/line";
import { TextoAlternado } from "../texto-alternado";

/** Apellido y nombre de un docente nuevo, con lo que dijo la IA al proponerlos. */
export type NombreEditable = Pick<NombrePropuesto, "nombre" | "confianza" | "motivos">;

/** Columnas fijas para que las casillas y los avisos queden alineados entre filas. */
const COLUMNAS = "grid grid-cols-[minmax(0,1fr)_10rem_10rem_2.75rem] items-center gap-x-3";

const MOTIVOS: Record<
  MotivoRevision,
  { Icono: typeof AlertTriangle; color: string; texto: (confianza: number | null) => string }
> = {
  dudoso: {
    Icono: HelpCircle,
    color: "text-yellow-600",
    texto: (confianza) =>
      `La IA no está segura del apellido y el nombre (${Math.round((confianza ?? 0) * 100)} %).`
  },
  porRegla: {
    Icono: Ruler,
    color: "text-orange-600",
    texto: () =>
      "La IA no respondió o se contradijo: se tomó el primer apellido y el resto como nombre."
  },
  sinFormato: {
    Icono: SpellCheck,
    color: "text-yellow-600",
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
    <div>
      <div
        aria-hidden="true"
        className={`${COLUMNAS} border-b border-stone-200 pb-1 text-sm text-stone-500`}
      >
        <span>Docente del SIU</span>
        <span>Apellido</span>
        <span>Nombre</span>
      </div>
      <ul className="divide-y divide-stone-200">
        {nombresSiu.map((nombreSiu) => (
          <FilaNombre
            key={nombreSiu}
            nombreSiu={nombreSiu}
            valor={nombres[nombreSiu]}
            onCambiar={(nombre) => onCambiar(nombreSiu, nombre)}
          />
        ))}
      </ul>
    </div>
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
    <li className={`${COLUMNAS} py-2`}>
      <p className="truncate text-base tracking-tight text-stone-900" title={nombreSiu}>
        {nombreSiu}
      </p>
      <input
        aria-label={`Apellido de ${nombreSiu}`}
        value={nombre.apellidos}
        onChange={(e) => onCambiar({ ...nombre, apellidos: e.target.value })}
        className="w-full rounded border border-stone-300 px-2 py-1 text-base text-stone-900"
      />
      <input
        aria-label={`Nombre de ${nombreSiu}`}
        value={nombre.nombres}
        onChange={(e) => onCambiar({ ...nombre, nombres: e.target.value })}
        className="w-full rounded border border-stone-300 px-2 py-1 text-base text-stone-900"
      />
      <div className="flex items-center gap-1.5">
        {valor?.motivos.map((motivo) => {
          const { Icono, color, texto } = MOTIVOS[motivo];
          return (
            <span key={motivo} title={texto(valor.confianza)} className="cursor-help">
              <Icono size={18} aria-hidden="true" className={`shrink-0 ${color}`} />
              <span className="sr-only">{texto(valor.confianza)}</span>
            </span>
          );
        })}
      </div>
    </li>
  );
}
