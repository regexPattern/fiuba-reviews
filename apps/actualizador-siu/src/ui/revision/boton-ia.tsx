import { Sparkles } from "@withicons/react/line";
import { TextoAlternado } from "@/ui/shared/texto-alternado";

export function BotonIa({
  texto,
  textoEnCurso,
  title,
  estaEnCurso,
  estaCompleto,
  onClick
}: {
  texto: string;
  textoEnCurso: string;
  title: string;
  estaEnCurso: boolean;
  estaCompleto: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className="boton-ia boton-secundario w-40 justify-center disabled:pointer-events-none disabled:text-stone-400 disabled:[--relieve:var(--color-stone-300)]"
      title={title}
      aria-busy={estaEnCurso}
      disabled={estaEnCurso || estaCompleto}
      onClick={onClick}
    >
      <Sparkles size={16} aria-hidden="true" className="shrink-0 text-fiuba" />
      <TextoAlternado esAlternativo={estaEnCurso} texto={texto} alternativo={textoEnCurso} />
    </button>
  );
}
