import type { Resultado } from "@/ui/revision/revision-materias";
import { AlertTriangle, CheckCircle } from "@withicons/react/line";
import { formatearCuatrimestre } from "@/model/ofertas";

const PROBLEMAS_SITIO: Partial<Record<Resultado["estadoSitio"], string>> = {
  "sin-configurar": "No está configurada la revalidación del sitio.",
  fallo: "No se pudo revalidar el sitio."
};

export function Aplicada({ resultado }: { resultado: Resultado }) {
  const { ofertasProcesadas, estadoSitio } = resultado;
  const problemaSitio = PROBLEMAS_SITIO[estadoSitio];
  return (
    <main className="mx-auto w-full max-w-4xl space-y-6 px-6 pt-8">
      <div className="space-y-3">
        <h1 className="flex items-center gap-2 text-2xl/8 font-medium tracking-tight">
          <CheckCircle size={22} aria-hidden="true" className="shrink-0 text-fiuba" />
          Revisión aplicada
        </h1>
        <p className="text-stone-600">
          Se actualizaron {resultado.materias} materias: {resultado.catedrasActivadas} cátedras
          siguen activas, {resultado.catedrasCreadas} se crearon y {resultado.catedrasDesactivadas}{" "}
          se desactivaron.
        </p>
      </div>
      {problemaSitio && (
        <p className="flex items-start gap-2 rounded-md border-[1.5px] border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          <AlertTriangle size={18} aria-hidden="true" className="mt-px shrink-0" />
          <span>
            {problemaSitio} Revalidá <span className="font-mono">/planes</span> a mano para que
            muestre las ofertas procesadas.
          </span>
        </p>
      )}
      <section className="space-y-2">
        <h2 className="text-xl/8 font-medium tracking-tight text-stone-900">Ofertas procesadas</h2>
        {ofertasProcesadas.length > 0 ? (
          <ul className="space-y-1 text-stone-600">
            {ofertasProcesadas.map(({ carrera, cuatrimestre }) => (
              <li key={`${carrera} ${formatearCuatrimestre(cuatrimestre)}`}>
                {carrera} · <span className="font-mono">{formatearCuatrimestre(cuatrimestre)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-stone-600">
            Ninguna oferta quedó procesada por completo. Las que tienen materias pendientes siguen
            en proceso.
          </p>
        )}
      </section>
    </main>
  );
}
