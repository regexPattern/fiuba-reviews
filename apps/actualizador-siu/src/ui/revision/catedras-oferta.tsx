import type { MotivoRevision } from "@/model/docentes";
import type { ComisionUnificada } from "@/model/ofertas";
import type {
  CatedraEnRevision,
  IntegranteCatedra,
  ResumenMateria
} from "@/model/revision/revision";
import { AlertTriangle, ChevronRight, MinusCircle, Plus } from "@withicons/react/line";
import { compararVersiones } from "@/model/revision/diferencias";
import { Progreso } from "@/ui/shared/progreso";
import { Comparados } from "./comparados";
import { Desplegable, Seccion } from "./seccion";
import { describirComision, enumerarCarreras } from "./textos";

const MOTIVOS = {
  recortado: "Vinculado con un nombre del SIU recortado",
  "nombre-distinto": "Vinculado con un nombre que no se parece al del SIU",
  "otra-grafia": "Vinculado con la otra grafía",
  "sin-vinculo": "Sin vínculo en la materia"
} satisfies Record<MotivoRevision, string>;

export function CatedrasOferta({ resumen }: { resumen: ResumenMateria }) {
  const { catedras, catedrasResueltas, catedrasPorDesactivar, materia } = resumen;
  const hayActivas =
    materia.tipo === "con-oferta" && materia.catedrasRegistradas.some((c) => c.activa);
  return (
    <Seccion
      titulo="Cátedras activas"
      contador={<Progreso resueltos={catedrasResueltas} total={catedras.length} />}
    >
      <ul className="space-y-3">
        {catedras.map((catedra) => (
          <FilaCatedra
            key={catedra.integrantes.map((i) => i.nombreSiu).join("\n")}
            catedra={catedra}
          />
        ))}
      </ul>
      {hayActivas && <Desactivaciones nombres={catedrasPorDesactivar} />}
    </Seccion>
  );
}

function Desactivaciones({ nombres }: { nombres: string[] | null }) {
  if (!nombres) {
    return (
      <p className="text-sm text-stone-500">
        Cuando todos los docentes tengan destino, vas a ver acá qué cátedras se desactivarían.
      </p>
    );
  }
  if (nombres.length === 0) {
    return <p className="text-sm text-stone-500">No se desactivaría ninguna cátedra.</p>;
  }
  return (
    <div className="space-y-2 rounded-md border-[1.5px] border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
      <p className="flex items-start gap-2 font-medium">
        <MinusCircle size={18} aria-hidden="true" className="mt-px shrink-0" />
        {nombres.length === 1
          ? "Se desactivaría 1 cátedra que hoy está activa"
          : `Se desactivarían ${nombres.length} cátedras que hoy están activas`}
      </p>
      <ul className="space-y-0.5 pl-6.5 wrap-anywhere uppercase">
        {nombres.map((nombre, i) => (
          <li key={i}>{nombre}</li>
        ))}
      </ul>
    </div>
  );
}

function FilaCatedra({ catedra }: { catedra: CatedraEnRevision }) {
  const cursos = [...new Set(catedra.comisiones.map(describirComision))];
  return (
    <li className="flex min-h-[31px] items-start gap-2 pt-1">
      <ChevronRight size={14} aria-hidden="true" className="mt-[5px] shrink-0 text-stone-400" />
      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 wrap-anywhere">
          <NombreCatedra integrantes={catedra.integrantes} />
          <span className="text-sm text-stone-500" title={catedra.comisiones.join("\n")}>
            <ConNumerosMono texto={cursos.join(" · ")} />
          </span>
        </div>
        {catedra.comisionesConDiferencias.map((comision, i) => (
          <ListasOriginales key={i} comision={comision} />
        ))}
      </div>
      {catedra.esNueva && (
        <span className="flex shrink-0 items-center gap-1 text-sm/6 whitespace-nowrap text-stone-500">
          <Plus size={14} aria-hidden="true" className="text-fiuba" />
          Nueva
        </span>
      )}
    </li>
  );
}

function ListasOriginales({ comision }: { comision: ComisionUnificada }) {
  const listas = compararVersiones(comision);
  const cantidad = listas.filter((l) => l.docentes.length > 0).length;
  return (
    <div className="space-y-1">
      {!comision.tieneVersionCompleta && (
        <p className="flex items-start gap-1.5 text-sm text-amber-800">
          <AlertTriangle size={14} aria-hidden="true" className="mt-[3px] shrink-0" />
          <span>
            Las carreras publicaron listas diferentes. Juntamos los docentes de{" "}
            {cantidad > 2 ? `las ${cantidad}` : "ambas"} versiones.
          </span>
        </p>
      )}
      <Desplegable titulo={`Ver listas originales de ${describirComision(comision.nombre)}`}>
        <ul className="space-y-2 text-sm wrap-anywhere text-stone-600">
          {listas.map(({ carreras, docentes }) => (
            <li key={carreras.join("\n")}>
              <span className="block font-medium text-stone-900">{enumerarCarreras(carreras)}</span>
              <Comparados valores={docentes} vacio="Sin docentes" />
            </li>
          ))}
        </ul>
      </Desplegable>
    </div>
  );
}

function NombreCatedra({ integrantes }: { integrantes: IntegranteCatedra[] }) {
  return (
    <h4 className="text-base tracking-tight text-stone-900 uppercase">
      {integrantes.map((d, i) => {
        const motivo = MOTIVOS[d.motivo ?? "sin-vinculo"];
        return (
          <span key={d.nombreSiu}>
            {i > 0 && "-"}
            {d.pendiente ? (
              <span
                className="inline-block rounded border border-dashed border-stone-400 bg-stone-100 px-1 leading-5 text-stone-500"
                title={motivo}
              >
                <span className="sr-only">Docente pendiente ({motivo}): </span>
                {d.nombreCorto}
              </span>
            ) : (
              d.nombreCorto
            )}
          </span>
        );
      })}
    </h4>
  );
}

function ConNumerosMono({ texto }: { texto: string }) {
  return texto.split(/(\b\d+[A-Z]?\b)/i).map((parte, i) =>
    i % 2 ? (
      <span key={i} className="font-mono">
        {parte}
      </span>
    ) : (
      parte
    )
  );
}
