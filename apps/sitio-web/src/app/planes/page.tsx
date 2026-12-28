import type { Metadata } from "next";
import { getOfertasCarreras } from "@/server/db/queries/ofertas";
import { PasosOferta } from "./_componentes/pasos-oferta";
import { TablaOfertas } from "./_componentes/tabla-ofertas";

export const metadata: Metadata = {
  title: "Ofertas de comisiones",
  description:
    "Enviá la oferta de comisiones de tu carrera para actualizar las cátedras de FIUBA Reviews.",
  robots: { index: false, follow: false }
};

export default async function Page() {
  const { ofertas, ultimoCuatrimestre } = await getOfertasCarreras();

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 md:px-6 md:py-12">
      <header className="max-w-2xl space-y-3">
        <p className="rotulo text-fiuba">Colaborar</p>
        <h1 className="text-3xl font-medium tracking-tight text-stone-900">
          Ofertas de comisiones
        </h1>
        <p className="text-base/relaxed text-stone-700">
          El SIU solo te muestra la oferta de comisiones de tu carrera. Yo solo puedo ver la de
          Ingeniería en Informática. Desde el primer cuatrimestre de 2025, actualizo las cátedras
          con las ofertas que me mandan estudiantes de cada carrera.
        </p>
      </header>

      <div className="mt-10 grid items-start gap-10 lg:grid-cols-2 lg:gap-12">
        <section aria-labelledby="estado" className="space-y-4">
          <h2 id="estado" className="text-xl font-medium tracking-tight text-stone-900">
            Estado por carrera
          </h2>
          <TablaOfertas ofertas={ofertas} ultimoCuatrimestre={ultimoCuatrimestre} />
        </section>

        <section aria-labelledby="enviar" className="space-y-4">
          <h2 id="enviar" className="text-xl font-medium tracking-tight text-stone-900">
            Enviar la oferta de tu carrera
          </h2>
          <PasosOferta ofertas={ofertas} />
        </section>
      </div>
    </main>
  );
}
