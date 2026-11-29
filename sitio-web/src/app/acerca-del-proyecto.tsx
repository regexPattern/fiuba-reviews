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
            Dolly FIUBA era el sitio original en donde los estudiantes de FIUBA publicaban
            calificaciones y comentarios de los docentes con los que cursaban. Como alumno, desde
            que entré a la facultad fue un recurso invaluable al momento de elegir cátedras al
            iniciar cada cuatrimestre.
          </p>
          <p>
            Ahora que Dolly ya no está en funcionamiento, me parece necesario mantener activa una
            plataforma donde los alumnos puedan comentar sobre sus experiencias con las diferentes
            cátedras.
          </p>
          <p>
            El proyecto arrancó en 2023 con el aval de los autores originales de Dolly, a quienes
            les pedí permiso para usar sus datos en{" "}
            <a
              href="https://github.com/lugfi/dolly/issues/80"
              className="text-fiuba underline decoration-fiuba/40 underline-offset-2 hover:decoration-fiuba"
            >
              un issue de su repositorio
            </a>
            . Gracias a eso, sus más de diez años de comentarios siguen disponibles acá.
          </p>
        </div>
      </div>
    </section>
  );
}
