import type { ComentarioDestacado } from "@/server/db/queries/comentarios";
import { Quote, Star } from "@withicons/react/plush";
import { formatearCuatrimestre } from "@/lib/cuatrimestres";
import { formatearPuntaje } from "@/lib/utils";
import { getComentariosDestacados } from "@/server/db/queries/comentarios";
import { COMENTARIOS_DESTACADOS } from "./comentarios-destacados";
import { MuroExpandible } from "./muro-expandible";

const MAX_COMENTARIOS_MOBILE = 3;

export async function MuroComentarios() {
  const comentarios = await getComentariosDestacados(COMENTARIOS_DESTACADOS);

  return (
    <MuroExpandible>
      <ul className="gap-4 sm:columns-2 lg:columns-3">
        {comentarios.map((comentario, i) => (
          <li
            key={comentario.codigo}
            className={`mb-3 break-inside-avoid sm:mb-4 ${i >= MAX_COMENTARIOS_MOBILE ? "max-sm:group-data-[expandido=false]:hidden" : ""}`}
          >
            <TarjetaComentario comentario={comentario} />
          </li>
        ))}
      </ul>
    </MuroExpandible>
  );
}

export function MuroComentariosCargando() {
  const altos = ["h-44", "h-36", "h-52", "h-40", "h-48", "h-36", "h-44", "h-52", "h-40"];
  const ocultoEnMobile = (i: number) => (i >= MAX_COMENTARIOS_MOBILE ? "max-sm:hidden" : "");

  return (
    <div aria-hidden="true" className="gap-4 sm:columns-2 lg:columns-3">
      {altos.map((alto, i) => (
        <div
          key={i}
          className={`mb-3 break-inside-avoid relieve bg-stone-50 sm:mb-4 ${alto} ${ocultoEnMobile(i)}`}
        />
      ))}
    </div>
  );
}

function TarjetaComentario({ comentario }: { comentario: ComentarioDestacado }) {
  const { docente, materia } = comentario;

  return (
    <article className="flex flex-col gap-3 relieve bg-white p-3.5 sm:gap-4 sm:p-4">
      <div className="flex items-center justify-between gap-2">
        <Quote size={20} aria-hidden="true" className="text-stone-300" />
        <span className="flex items-center gap-1.5 text-sm text-stone-700">
          <span className="sr-only">Calificación:</span>
          <span className="font-mono tabular-nums">{formatearPuntaje(comentario.promedio)}</span>
          <Star size={16} aria-hidden="true" className="text-fiuba" />
        </span>
      </div>
      <blockquote className="text-base/relaxed whitespace-pre-wrap text-stone-700">
        {comentario.contenido.trim()}
      </blockquote>
      <footer className="flex items-end justify-between gap-3 border-t border-stone-200 pt-2.5 sm:pt-3">
        <div className="min-w-0">
          <p className="font-medium tracking-tight text-stone-900">{docente}</p>
          <p className="truncate text-sm text-stone-500">
            <span className="font-mono">{materia.codigo}</span> · {materia.nombre}
          </p>
        </div>
        <span className="shrink-0 font-mono text-xs text-stone-400 tabular-nums">
          {formatearCuatrimestre(comentario.cuatrimestre)}
        </span>
      </footer>
    </article>
  );
}
