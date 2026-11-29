import { Headset } from "@withicons/react/line";

export function BotonContacto() {
  return (
    <button
      type="button"
      id="boton-comentarios"
      aria-label="Contacto"
      className="boton-terciario h-9"
    >
      <Headset size={18} aria-hidden="true" className="text-amber-600" />
      <span className="hidden sm:inline">Contacto</span>
    </button>
  );
}
