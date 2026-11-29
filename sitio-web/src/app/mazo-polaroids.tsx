"use client";

import Image, { type StaticImageData } from "next/image";
import { useState } from "react";
import dollyLogo from "@/assets/dolly-logo.png";
import dollyOveja from "@/assets/dolly-oveja.png";

export type Captura = { imagen: StaticImageData; alt: string };

/* Desde la foto de arriba hacia el fondo del mazo. */
const POSICIONES = [
  "translate(0, 0) rotate(-2deg)",
  "translate(10px, 7px) rotate(2deg)",
  "translate(-8px, 11px) rotate(-4.5deg)"
];

const TRANSFORM_SALIDA = "translate(0, -12%) rotate(-4deg) scale(1.02)";
const DURACION_SALIDA_MS = 240;

/** Muestra las capturas como un mazo de polaroids: al hacer click, la de arriba pasa al fondo. */
export function MazoPolaroids({ capturas }: { capturas: Captura[] }) {
  const [primera, setPrimera] = useState(0);
  const [saliendo, setSaliendo] = useState(false);
  const actual = capturas[primera];

  function handleClick() {
    if (saliendo) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setPrimera((primera + 1) % capturas.length);
      return;
    }

    setSaliendo(true);
    setTimeout(() => {
      setPrimera((p) => (p + 1) % capturas.length);
      setSaliendo(false);
    }, DURACION_SALIDA_MS);
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={`${actual.alt} Mostrar la siguiente captura.`}
      className="mx-auto grid w-full max-w-md min-w-0 cursor-pointer outline-none focus-visible:outline-2 focus-visible:outline-offset-8 focus-visible:outline-fiuba"
    >
      {capturas.map((captura, i) => {
        const posicion = (i - primera + capturas.length) % capturas.length;
        const esLaDeArriba = posicion === 0;

        return (
          <span
            key={captura.alt}
            aria-hidden="true"
            style={{
              zIndex: capturas.length - posicion,
              transform: esLaDeArriba && saliendo ? TRANSFORM_SALIDA : POSICIONES[posicion]
            }}
            className="col-start-1 row-start-1 block bg-white p-3 pb-4 shadow-[0_1px_2px_rgb(0_0_0/0.08),0_12px_28px_-8px_rgb(0_0_0/0.2)] ring-1 ring-stone-200 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none sm:p-4 sm:pb-5"
          >
            <Image
              src={captura.imagen}
              alt=""
              placeholder="blur"
              sizes="(min-width: 768px) 416px, calc(100vw - 56px)"
              className="h-auto w-full ring-1 ring-stone-200"
            />
            <span className="mt-4 flex items-center justify-center gap-3 sm:mt-5 sm:gap-4">
              <Image src={dollyOveja} alt="" sizes="64px" className="size-12 shrink-0 sm:size-14" />
              <Image src={dollyLogo} alt="" sizes="176px" className="h-auto w-32 sm:w-40" />
            </span>
          </span>
        );
      })}
    </button>
  );
}
