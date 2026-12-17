import { Megaphone } from "@withicons/react/line";
import { BotonCerrarNoticia } from "./boton-cerrar-noticia";

/* Cambiar el id hace que la noticia nueva les aparezca también a quienes cerraron la anterior. */
const NOTICIA_ID = "actualizacion-ofertas-2026-2c";
const CLAVE_NOTICIA_CERRADA = `noticia-cerrada:${NOTICIA_ID}`;

/* Corre durante el parseo, antes del primer paint, así la noticia cerrada no llega a verse. */
const SCRIPT = `try {
  if (localStorage.getItem(${JSON.stringify(CLAVE_NOTICIA_CERRADA)})) {
    document.documentElement.dataset.noticiaCerrada = "";
  }
} catch {}`;

/*
 * No se llama "anuncio" porque los bloqueadores de publicidad pueden ocultar elementos con ese
 * nombre.
 *
 * Va en el flujo, así no tapa el comienzo de la página, y queda sticky debajo del header. En el
 * app shell no es sticky para no pisar la barra sticky de mobile, y en escritorio se oculta porque
 * el shell ocupa todo el viewport y se mete debajo del header.
 */
export function Noticia() {
  return (
    <>
      <aside
        id="noticia"
        aria-label="Noticia"
        className="sticky top-(--header-height) z-30 border-b border-stone-300 bg-white/75 backdrop-blur-xl in-data-noticia-cerrada:hidden con-app-shell:static md:con-app-shell:hidden"
      >
        <div className="bg-fiuba/10">
          <div className="relative mx-auto flex max-w-6xl items-center justify-center gap-2 px-12 py-2.5 text-fiuba-oscuro">
            <Megaphone size={16} aria-hidden="true" className="shrink-0" />
            <p className="text-sm text-pretty">
              Estoy actualizando las ofertas de comisiones a las más recientes. Bancame un toque,
              que estoy hasta las manos cerrando el cuatri. Gracias a todos los que contribuyeron
              mandando las ofertas de sus carreras.
            </p>
            <BotonCerrarNoticia
              clave={CLAVE_NOTICIA_CERRADA}
              className="absolute top-1/2 right-2 -translate-y-1/2 md:right-4"
            />
          </div>
        </div>
      </aside>
      <script dangerouslySetInnerHTML={{ __html: SCRIPT }} />
    </>
  );
}
