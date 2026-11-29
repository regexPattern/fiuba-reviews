import Image from "next/image";
import dollyLogo from "@/assets/dolly-logo.png";
import dollyOveja from "@/assets/dolly-oveja.png";
import dollyScreenshot from "@/assets/dolly-screenshot.png";

export function AcercaDelProyecto() {
  return (
    <section
      aria-labelledby="acerca-del-proyecto"
      className="grid items-center gap-10 py-12 md:grid-cols-2 md:gap-12 md:py-20"
    >
      <figure className="min-w-0">
        <div className="relieve bg-white p-2">
          <Image
            src={dollyScreenshot}
            alt="El sitio original de Dolly FIUBA, con su formulario para calificar docentes."
            placeholder="blur"
            sizes="(min-width: 1152px) 528px, (min-width: 768px) calc((100vw - 96px) / 2), calc(100vw - 32px)"
            className="h-auto w-full rounded-sm"
          />
        </div>
        <figcaption className="mt-6 flex items-center justify-center gap-3 sm:gap-4">
          <Image
            src={dollyOveja}
            alt="La oveja Dolly"
            sizes="64px"
            className="size-12 shrink-0 sm:size-16"
          />
          <Image src={dollyLogo} alt="Dolly" sizes="176px" className="h-auto w-36 sm:w-44" />
        </figcaption>
      </figure>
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
