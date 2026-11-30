import { connection } from "next/server";
import { getOfertasRecibidas } from "@/server/db/queries/ofertas";

export default async function Page() {
  await connection();
  const ofertas = await getOfertasRecibidas();

  return (
    <section className="space-y-4">
      <h1 className="text-xl font-semibold tracking-tight text-stone-900">Ofertas recibidas</h1>
      {ofertas.length === 0 ? (
        <p className="text-sm text-stone-600">No hay ofertas pendientes de procesar.</p>
      ) : (
        <ul className="divide-y divide-stone-200 relieve bg-white">
          {ofertas.map((oferta) => (
            <li
              key={`${oferta.carrera}-${oferta.cuatrimestre.anio}-${oferta.cuatrimestre.numero}`}
              className="flex items-center justify-between gap-4 px-3 py-2 text-sm"
            >
              <span className="text-stone-900">{oferta.carrera}</span>
              <span className="flex items-center gap-4 font-mono text-xs text-stone-500">
                <span>{oferta.caracteres.toLocaleString("es-AR")} caracteres</span>
                <span className="text-stone-900">
                  {oferta.cuatrimestre.numero}C{oferta.cuatrimestre.anio}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
