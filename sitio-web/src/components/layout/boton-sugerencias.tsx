import "@withicons/motion/motion.css";
import "@withicons/motion/icons/lightbulb.css";
import { Lightbulb } from "@withicons/react/line";

export function BotonSugerencias() {
  return (
    <button
      type="button"
      id="boton-comentarios"
      aria-label="Sugerencias"
      className="wm-trigger boton-terciario h-9"
    >
      <Lightbulb
        size={18}
        aria-hidden="true"
        data-wm="lightbulb"
        className="wm wm-hover text-stone-500"
      />
      <span className="hidden sm:inline">Sugerencias</span>
    </button>
  );
}
