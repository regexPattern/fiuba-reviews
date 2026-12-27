import "server-only";
import { env } from "@/env";
import { createDb } from "@fiuba-reviews/db";

export const db = createDb(env.DATABASE_URL);

export { schema } from "@fiuba-reviews/db";

export type Transaccion = Parameters<Parameters<typeof db.transaction>[0]>[0];

export type AlConfirmar = (accion: () => void | Promise<void>) => void;

export async function conTransaccion<T>(
  fn: (tx: Transaccion, alConfirmar: AlConfirmar) => Promise<T>,
  opciones?: Parameters<typeof db.transaction>[1]
): Promise<T> {
  const pendientes: (() => void | Promise<void>)[] = [];
  const resultado = await db.transaction(
    (tx) => fn(tx, (accion) => pendientes.push(accion)),
    opciones
  );
  for (const accion of pendientes) {
    await accion();
  }
  return resultado;
}
