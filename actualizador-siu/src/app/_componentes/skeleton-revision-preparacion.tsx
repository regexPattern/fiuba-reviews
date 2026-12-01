const SECCIONES = [
  { titulo: "w-56", filas: ["w-44", "w-36", "w-52"], conAccion: true },
  { titulo: "w-52", filas: ["w-40", "w-48", "w-32", "w-44"], conAccion: false }
];

export function SkeletonRevisionPreparacion() {
  return (
    <>
      <output className="sr-only">Cargando la revisión de ofertas…</output>
      <div aria-hidden="true" className="space-y-8 select-none motion-safe:animate-pulse">
        {SECCIONES.map(({ titulo, filas, conAccion }) => (
          <div key={titulo} className="space-y-3">
            <div className="space-y-2">
              <div className={`h-8 max-w-full rounded-sm bg-stone-200 ${titulo}`} />
              <div className="h-4 w-4/5 rounded-sm bg-stone-100" />
            </div>
            <div className="space-y-3">
              <div className={conAccion ? "space-y-2" : "flex flex-wrap gap-2"}>
                {filas.map((ancho, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <div className={`h-7.5 max-w-full rounded-full bg-stone-100 ${ancho}`} />
                    {conAccion && <div className="h-8 w-36 shrink-0 rounded-md bg-stone-100" />}
                  </div>
                ))}
              </div>
              {!conAccion && <div className="h-5 w-3/5 rounded-sm bg-stone-100" />}
            </div>
          </div>
        ))}
        <div className="flex justify-end border-t border-stone-200 pt-4">
          <div className="h-8 w-36 rounded-md bg-stone-200" />
        </div>
      </div>
    </>
  );
}
