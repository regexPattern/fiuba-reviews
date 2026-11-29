import type { ReactNode } from "react";
import { ArrowUpRight } from "@withicons/react/line";
import dollyEncuesta from "@/assets/dolly-encuesta.webp";
import dollyResultadosCurso from "@/assets/dolly-resultados-curso.webp";
import dollyResultadosDocente from "@/assets/dolly-resultados-docente.webp";
import { type Captura, MazoPolaroids } from "./mazo-polaroids";

const CAPTURAS: Captura[] = [
  {
    imagen: dollyEncuesta,
    alt: "Dolly FIUBA: el formulario para calificar a los docentes de un curso."
  },
  {
    imagen: dollyResultadosCurso,
    alt: "Dolly FIUBA: los resultados de una materia, con el puntaje de cada curso y sus docentes."
  },
  {
    imagen: dollyResultadosDocente,
    alt: "Dolly FIUBA: el ranking de todos los docentes que dieron una materia."
  }
];

export function AcercaDelProyecto() {
  return (
    <section
      aria-labelledby="acerca-del-proyecto"
      className="grid items-center gap-10 py-12 md:grid-cols-2 md:gap-12 md:py-20"
    >
      <MazoPolaroids capturas={CAPTURAS} />
      <div className="min-w-0">
        <h2
          id="acerca-del-proyecto"
          className="text-2xl font-semibold tracking-tight text-stone-900 sm:text-3xl"
        >
          Acerca del proyecto
        </h2>
        <div className="mt-5 space-y-4 text-base/relaxed text-pretty text-stone-600">
          <p>
            Cuando entré a la facu,{" "}
            <LinkExterno href="https://github.com/lugfi/dolly">Dolly FIUBA</LinkExterno> era la
            herramienta que todos usábamos para ver calificaciones y comentarios de los docentes
            antes de inscribirnos en las materias cada cuatrimestre. Era una herramienta
            increíblemente útil si no sabías nada de las cátedras de las materias en las que te
            inscribías, como siempre me pasaba a mí.
          </p>
          <p>
            En 2023 me propuse ayudar a los chicos de Dolly con algunas propuestas de mejora que
            tenía en mente. Fue así como, con el{" "}
            <LinkExterno href="https://github.com/lugfi/dolly/issues/80">
              aval de los autores originales de Dolly
            </LinkExterno>
            , nació FIUBA Reviews. La idea era proponer cambios para mejorar la aplicación original,
            pero se terminó convirtiendo en un proyecto nuevo casi desde cero. Gracias a Dolly,
            FIUBA Reviews tiene comentarios que datan desde 2014.
          </p>
          <p>
            Ahora que Dolly ya no está en funcionamiento, me parece necesario mantener activa una
            plataforma donde los alumnos puedan comentar sobre sus experiencias con las diferentes
            cátedras. Dolly fue una herramienta invaluable para mí, especialmente durante mis
            primeros años en la facultad, y espero que FIUBA Reviews mantenga vivo su legado para
            los futuros ingenieros e ingenieras.
          </p>
        </div>
      </div>
    </section>
  );
}

function LinkExterno({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="text-fiuba underline decoration-fiuba/40 underline-offset-2 hover:decoration-fiuba"
    >
      {children}
      <ArrowUpRight
        size={14}
        aria-hidden="true"
        className="ml-0.5 inline-block align-baseline text-stone-400"
      />
    </a>
  );
}
