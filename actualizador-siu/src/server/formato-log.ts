import "server-only";

const RESET = "\x1b[0m";
const ATENUADO = "\x1b[2m";
const ITALICA = "\x1b[3m";

const NIVELES: Record<number, string> = {
  10: "\x1b[35mTRACE",
  20: "\x1b[34mDEBUG",
  30: "\x1b[32m INFO",
  40: "\x1b[33m WARN",
  50: "\x1b[31mERROR",
  60: "\x1b[1;31mFATAL"
};

/**
 * Formatea una línea JSON de pino en una línea de texto con colores ANSI, al estilo de `tracing`
 * de Rust: `2026-11-30T21:30:32.594Z  INFO ofertas: Mensaje. clave="valor"`.
 */
export function formatearLog(linea: string) {
  const { level, time, scope, msg, err, ...campos } = JSON.parse(linea) as Record<string, unknown>;

  const partes = [
    `${ATENUADO}${new Date(Number(time)).toISOString()}${RESET}`,
    `${NIVELES[Number(level)] ?? level}${RESET}`
  ];
  if (scope) partes.push(`${ATENUADO}${String(scope)}:${RESET}`);
  if (msg) partes.push(String(msg));
  for (const [clave, valor] of Object.entries(campos)) {
    partes.push(`${ITALICA}${clave}${RESET}${ATENUADO}=${RESET}${JSON.stringify(valor)}`);
  }

  const error = err as { message?: string; stack?: string } | undefined;
  if (!error) return partes.join(" ");

  partes.push(`${ITALICA}err${RESET}${ATENUADO}=${RESET}${JSON.stringify(error.message)}`);
  return `${partes.join(" ")}\n${ATENUADO}${error.stack ?? ""}${RESET}`;
}
