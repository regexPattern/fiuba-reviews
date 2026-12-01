import { IconAlertTriangle } from "@tabler/icons-react";
import { formatearCuatrimestre, type MateriaListada, type Resolucion } from "@/lib/ofertas";

function resumirCarreras(carreras: string[]) {
  return carreras.length === 1 ? carreras[0] : `${carreras.length} carreras`;
}

function describirResolucion(resolucion: Resolucion, carreras: number) {
  switch (resolucion) {
    case "oferta-mas-reciente":
      return "Oferta más reciente";
    case "coincidentes":
      return `Coinciden ${carreras} carreras`;
    case "union":
      return `Unión de ${carreras} carreras`;
    case "discrepancias":
      return `Unión de ${carreras} carreras con discrepancias`;
  }
}

export function DetalleMateria({ materia }: { materia: MateriaListada }) {
  return (
    <div className="space-y-8 p-6">
      <header className="space-y-2">
        <h2 className="text-xl/7 font-medium tracking-tight text-stone-900">
          <span className="font-mono">{materia.codigo}</span>
          <span className="mx-2">•</span>
          {materia.nombre}
        </h2>
        <p className="flex items-center gap-2 text-sm">
          <span className="rounded-full border border-stone-300 bg-stone-50 px-2 py-0.5 font-mono text-sm text-stone-700">
            {formatearCuatrimestre(materia.cuatrimestre)}
          </span>
          <span
            className={`flex items-center gap-1 rounded-full border px-2 py-0.5 text-sm ${materia.resolucion === "discrepancias" ? "border-yellow-300 bg-yellow-50 text-yellow-800" : "border-stone-300 bg-stone-50 text-stone-700"}`}
            title={materia.carreras.join("\n")}
          >
            {materia.resolucion === "discrepancias" ? (
              <IconAlertTriangle size={14} className="shrink-0" />
            ) : null}
            {describirResolucion(materia.resolucion, materia.carreras.length)}
          </span>
        </p>
      </header>

      <section className="space-y-2">
        <h3 className="rotulo text-stone-500">Cátedras · {materia.catedras.length}</h3>
        {materia.catedras.length === 0 ? (
          <p className="text-sm text-stone-500">No tiene comisiones de cursada con docentes.</p>
        ) : (
          <ul className="divide-y divide-stone-200">
            {materia.catedras.map((catedra) => (
              <li key={catedra.docentes.map((d) => d.nombre).join("\n")} className="space-y-2 py-4">
                <ul className="space-y-0.5">
                  {catedra.docentes.map((docente) => (
                    <li key={docente.nombre} className="flex items-baseline gap-3">
                      <span className="text-base tracking-tight text-stone-900">
                        {docente.nombre}
                      </span>
                      {docente.rol ? (
                        <span className="text-sm text-stone-500">{docente.rol}</span>
                      ) : null}
                    </li>
                  ))}
                </ul>
                <p className="text-sm text-stone-500" title={catedra.carreras.join("\n")}>
                  {catedra.comisiones.join(" · ")} · {resumirCarreras(catedra.carreras)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
