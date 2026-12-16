"use client";

import { Field } from "@base-ui/react/field";
import { Slider } from "@base-ui/react/slider";
import { Star } from "@withicons/react/plush";
import { type PointerEvent, useState } from "react";
import { MAX_PUNTAJE, MIN_PUNTAJE } from "@/lib/calificaciones";
import { formatearPuntaje } from "@/lib/utils";

const ESTRELLAS = Array.from({ length: MAX_PUNTAJE }, (_, i) => i + 1);

export function SelectorPuntaje({
  label,
  valor,
  onChange,
  invalido
}: {
  label: string;
  valor: number | undefined;
  onChange: (valor: number) => void;
  invalido?: boolean;
}) {
  const [resaltado, setResaltado] = useState<number | null>(null);
  const mostrado = resaltado ?? valor ?? 0;

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "mouse" || event.buttons !== 0) {
      return;
    }
    setResaltado(calcularPuntaje(event));
  }

  return (
    <Field.Root invalid={invalido} className="group">
      <Slider.Root
        /*
         * El mínimo es 0 y no MIN_PUNTAJE porque el slider necesita un valor
         * aun sin puntaje. El 0 solo representa la ausencia de puntaje y nunca
         * se guarda.
         */
        min={0}
        max={MAX_PUNTAJE}
        step={0.5}
        largeStep={1}
        value={valor ?? 0}
        onValueChange={(nuevo) => {
          setResaltado(null);
          onChange(Math.max(nuevo as number, MIN_PUNTAJE));
        }}
        className="flex items-center gap-3 py-0.5 md:gap-4 md:py-0.5"
      >
        <Slider.Label className="min-w-0 flex-1 text-sm text-stone-700 group-data-invalid:text-red-700">
          {label}
        </Slider.Label>
        <Slider.Control
          data-base-ui-swipe-ignore
          className="-ml-2 shrink-0 cursor-pointer touch-none rounded-md pr-2 select-none has-focus-visible:outline-2 has-focus-visible:outline-fiuba"
        >
          <Slider.Track
            onPointerMove={handlePointerMove}
            onPointerLeave={() => setResaltado(null)}
            className="relative flex w-40 translate-x-2"
          >
            {ESTRELLAS.map((estrella) => (
              <span key={estrella} className="flex size-8 items-center justify-center">
                <EstrellaPuntaje relleno={Math.min(Math.max(mostrado - (estrella - 1), 0), 1)} />
              </span>
            ))}
            <Slider.Thumb
              getAriaValueText={(_, puntaje) =>
                puntaje > 0 ? `${formatearPuntaje(puntaje)} de ${MAX_PUNTAJE}` : "Sin puntaje"
              }
              className="size-0 outline-none"
            />
          </Slider.Track>
        </Slider.Control>
        <span aria-hidden="true" className="w-6 shrink-0 text-right text-sm text-stone-500">
          <span className="font-mono tabular-nums">
            {mostrado > 0 ? formatearPuntaje(mostrado) : "–"}
          </span>
        </span>
      </Slider.Root>
    </Field.Root>
  );
}

/*
 * Devuelve el puntaje correspondiente a la posición del puntero sobre las estrellas, redondeado
 * hacia arriba a media estrella.
 */
function calcularPuntaje(event: PointerEvent<HTMLElement>) {
  const { left, width } = event.currentTarget.getBoundingClientRect();
  const crudo = ((event.clientX - left) / width) * MAX_PUNTAJE;
  return Math.min(Math.max(Math.ceil(crudo * 2) / 2, MIN_PUNTAJE), MAX_PUNTAJE);
}

function EstrellaPuntaje({ relleno }: { relleno: number }) {
  return (
    <span aria-hidden="true" className="pointer-events-none relative size-6">
      <Star
        size={24}
        className="absolute inset-0 [--with-plush-c1:var(--color-white)] [--with-plush-c2:var(--color-white)]"
      />
      {relleno > 0 && (
        <Star
          size={24}
          style={{ clipPath: `inset(0 ${(1 - relleno) * 100}% 0 0)` }}
          className="absolute inset-0 [--with-plush-c2:var(--color-amber-400)]"
        />
      )}
    </span>
  );
}
