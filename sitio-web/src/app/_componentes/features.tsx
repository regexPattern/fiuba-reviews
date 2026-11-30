import { Layers, Sparkles, Spy, Users } from "@withicons/react/line";
import "@withicons/motion/motion.css";
import "@withicons/motion/icons/layers.css";
import "@withicons/motion/icons/sparkles.css";
import "@withicons/motion/icons/spy.css";
import "@withicons/motion/icons/users.css";

const FEATURES = [
  {
    icono: Spy,
    animacion: "spy",
    titulo: "Calificaciones anónimas",
    descripcion:
      "Puntuá a tus docentes en nueve criterios y dejá tu comentario. Nadie sabe quién escribió qué."
  },
  {
    icono: Sparkles,
    animacion: "sparkles",
    titulo: "Resúmenes con IA",
    descripcion:
      "Cientos de docentes tienen un resumen de lo que opinan los estudiantes, para hacerte una idea sin leer todos los comentarios."
  },
  {
    icono: Layers,
    animacion: "layers",
    titulo: "Nuevos planes, misma historia",
    descripcion:
      "Más de diez años de comentarios de Dolly siguen acá, también en las materias de los planes nuevos."
  },
  {
    icono: Users,
    animacion: "users",
    titulo: "Cátedras de la comunidad",
    descripcion:
      "Las cátedras se arman con la oferta de comisiones que comparten los estudiantes. Si ves algo desactualizado, cargá la de tu carrera."
  }
];

export function Features() {
  return (
    <section aria-label="Qué ofrece FIUBA Reviews" className="pt-14 pb-10 sm:pt-20 sm:pb-12">
      <ul className="mx-auto grid max-w-4xl gap-x-12 gap-y-8 sm:grid-cols-2">
        {FEATURES.map(({ icono: Icono, animacion, titulo, descripcion }) => (
          <li key={titulo} className="wm-trigger flex min-w-0 gap-4">
            <span className="flex size-9 shrink-0 items-center justify-center relieve bg-white [--relieve-alto:2px]">
              <Icono
                size={20}
                aria-hidden="true"
                data-wm={animacion}
                className="wm wm-hover text-fiuba"
              />
            </span>
            <div className="min-w-0 space-y-1.5">
              <h3 className="leading-9 font-medium tracking-tight text-stone-900">{titulo}</h3>
              <p className="text-base/relaxed text-pretty text-stone-600">{descripcion}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
