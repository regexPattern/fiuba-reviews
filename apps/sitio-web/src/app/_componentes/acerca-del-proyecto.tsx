import type { ReactNode } from "react";
import { ArrowUpRight } from "@withicons/react/line";
import dollyEncuesta from "@/assets/dolly-encuesta.webp";
import dollyResultadosCurso from "@/assets/dolly-resultados-curso.webp";
import dollyResultadosDocente from "@/assets/dolly-resultados-docente.webp";
import { type Captura, MazoPolaroids } from "./mazo-polaroids";

const CAPTURAS: Captura[] = [
  {
    imagen: dollyEncuesta,
    alt: "Formulario de Dolly para calificar a los docentes de una cátedra."
  },
  {
    imagen: dollyResultadosCurso,
    alt: "Puntajes de las cátedras de una materia y de sus docentes en Dolly."
  },
  {
    imagen: dollyResultadosDocente,
    alt: "Docentes de una materia ordenados por puntaje en Dolly."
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
            Cuando entré a la facu, casi nunca conocía las cátedras de las materias que quería
            cursar. Antes de inscribirme, entraba a{" "}
            <LinkExterno href="https://github.com/lugfi/dolly">Dolly</LinkExterno> para ver cómo
            habían calificado a cada docente y leer los comentarios de otros estudiantes.
          </p>
          <p>
            En 2023 quise colaborar con Dolly. Con el{" "}
            <LinkExterno href="https://github.com/lugfi/dolly/issues/80">
              aval de sus autores
            </LinkExterno>
            , empecé a trabajar en algunos cambios. Terminé haciendo FIUBA Reviews casi desde cero.
            De Dolly conservé las calificaciones y los comentarios, algunos de 2014.
          </p>
          <p>
            Dolly cerró. Sigo manteniendo FIUBA Reviews porque esas reseñas me ayudaron a elegir con
            quién cursar, sobre todo en los primeros años. Si ya cursaste una materia, podés contar
            cómo te fue para que otros tengan esa misma ayuda.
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
