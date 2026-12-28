import type { Cuatrimestre } from "@/model/ofertas";
import type { AporteComparado, ParteComparada } from "@/model/revision/diferencias";
import type { EleccionAporte } from "@/model/revision/revision";
import { useId } from "react";
import { formatearCuatrimestre } from "@/model/ofertas";
import { Progreso } from "@/ui/shared/progreso";
import { Comparados } from "./comparados";
import { Seccion } from "./seccion";
import { abreviarCarrera, describirComision, enumerarComisiones } from "./textos";

export function EleccionesAporte({
  elecciones,
  cuatrimestre,
  onElegir
}: {
  elecciones: EleccionAporte[];
  cuatrimestre: Cuatrimestre;
  onElegir: (carrera: string, indice: number) => void;
}) {
  return (
    <Seccion
      titulo="Envíos con diferencias"
      contador={
        <Progreso
          resueltos={elecciones.filter((e) => e.elegido !== undefined).length}
          total={elecciones.length}
        />
      }
    >
      <ul className="space-y-6">
        {elecciones.map((eleccion) => (
          <li key={eleccion.carrera}>
            <OpcionesCarrera
              eleccion={eleccion}
              cuatrimestre={cuatrimestre}
              onElegir={(indice) => onElegir(eleccion.carrera, indice)}
            />
          </li>
        ))}
      </ul>
    </Seccion>
  );
}

function OpcionesCarrera({
  eleccion: { carrera, opciones, elegido },
  cuatrimestre,
  onElegir
}: {
  eleccion: EleccionAporte;
  cuatrimestre: Cuatrimestre;
  onElegir: (indice: number) => void;
}) {
  const grupo = useId();
  const hayDiferenciasVisibles = opciones.some((o) => o.partes.length || o.faltantes.length);
  return (
    <fieldset className="space-y-3">
      <legend className="text-stone-600">
        Hay {opciones.length} envíos de {abreviarCarrera(carrera)} del{" "}
        {formatearCuatrimestre(cuatrimestre)} que no publican lo mismo. Elegí cuál usar en esta
        materia.
      </legend>
      {!hayDiferenciasVisibles && (
        <p className="text-sm text-stone-500">
          Los docentes y los horarios coinciden. Solo cambia cómo se escriben los nombres de las
          comisiones.
        </p>
      )}
      <div className={`grid gap-3 ${opciones.length > 1 ? "lg:grid-cols-2" : ""}`}>
        {opciones.map((opcion, indice) => (
          <label
            key={indice}
            className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-stone-200 p-3 text-sm text-stone-700 has-checked:border-fiuba has-checked:bg-sky-50"
          >
            <input
              type="radio"
              name={grupo}
              checked={elegido === indice}
              onChange={() => onElegir(indice)}
              className="mt-0.5 size-4 shrink-0 accent-fiuba"
            />
            <span className="min-w-0 flex-1 space-y-2">
              <span className="block font-medium text-stone-900">Envío {indice + 1}</span>
              <DetalleAporte opcion={opcion} />
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function DetalleAporte({ opcion: { partes, faltantes } }: { opcion: AporteComparado }) {
  return (
    <>
      {partes.map((parte) => (
        <span key={`${parte.comision}\n${parte.subcomision ?? ""}`} className="block wrap-anywhere">
          <span className="block font-medium">
            {describirComision(parte.comision)}
            {parte.subcomision && ` · Subcomisión ${describirComision(parte.subcomision)}`}
          </span>
          <span className="block">
            <Comparados valores={parte.docentes} vacio={describirCampoVacio(parte)} />
          </span>
          <span className="block text-stone-500">
            <Comparados valores={parte.horarios} vacio="Sin horario definido" />
          </span>
        </span>
      ))}
      {faltantes.length > 0 && (
        <span className="block text-stone-500">No publica {enumerarComisiones(faltantes)}.</span>
      )}
    </>
  );
}

function describirCampoVacio({ campoDocentes }: ParteComparada) {
  return campoDocentes === "ausente" ? "No figura el campo de docentes" : "Sin docentes";
}
