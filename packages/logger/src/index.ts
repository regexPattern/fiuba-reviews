import type { Nivel } from "./niveles";
import pino, { type Logger } from "pino";
import pretty from "pino-pretty";

export type { Logger };

export { NIVELES, type Nivel } from "./niveles";

/**
 * Crea un logger de pino. Con `legible`, escribe una línea por evento para leer en la terminal. Sin
 * él, JSON para que lo indexe la plataforma.
 */
export function crearLogger({ nivel, legible }: { nivel: Nivel; legible: boolean }): Logger {
  /* Sacamos `base` porque `pid` y `hostname` no aportan en local ni en serverless functions. */
  const opciones = { level: nivel, base: undefined };
  if (legible) {
    return pino(opciones, crearSalidaLegible());
  }
  return pino(
    /*
     * Se imprime el nombre nivel, no el código para filtrar en la plataforma que retiene los logs
     * sin conocer la escala de pino.
     */
    { ...opciones, formatters: { level: (label) => ({ level: label }) } },
    crearSalidaJson()
  );
}

/**
 * Hay plataformas que clasifican cada línea por el stream o el método de `console` y no por el
 * campo `level`: los errores van a `stderr` y el resto (incluyendo warnings) a `stdout`.
 */
function crearSalidaJson() {
  return pino.multistream(
    [
      /**
       * Stream síncronos, como recomienda pino para serverless functions. Con escritura asíncrona.
       */
      { level: "debug", stream: pino.destination({ fd: 1, sync: true }) },
      { level: "error", stream: pino.destination({ fd: 2, sync: true }) }
    ],
    /* Cada línea va solo al stream de nivel más alto que le corresponde. */
    { dedupe: true }
  );
}

function crearSalidaLegible() {
  return pretty({
    translateTime: "SYS:HH:MM:ss",
    hideObject: true,
    customPrettifiers: {
      /* Alineado a la derecha en 5 caracteres, como `tracing` en Rust. */
      level: (_nivel, _key, _log, { label, labelColorized }) =>
        labelColorized.replace(label, label.padStart(5))
    },
    messageFormat: (log, messageKey, _levelLabel, { colors }) => {
      const { [messageKey]: msg, scope, level: _level, time: _time, err, ...resto } = log;
      const campos = Object.entries(resto)
        .map(([k, v]) => `${k}=${JSON.stringify(v)}`)
        .join(" ");
      const linea = `${scope ? `[${scope}] ` : ""}${msg}${campos ? ` ${colors.gray(campos)}` : ""}`;
      /* `hideObject` también oculta `err`, así que el stack se agrega a mano. */
      const stack = (err as { stack?: string } | undefined)?.stack;
      return stack ? `${linea}\n    ${stack.replaceAll("\n", "\n    ")}` : linea;
    }
  });
}
