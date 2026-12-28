import type { GrafiaEnRevision, GrafiasEnRevision } from "@/model/revision/materia-con-oferta";
import type { ReactNode } from "react";
import { AlertTriangle, Check, Link, Undo } from "@withicons/react/line";
import { useState } from "react";
import { normalizarNombre } from "@/model/nombres";
import { claveGrafias } from "@/model/preparacion/grafias";
import { compararGrafias, type Segmento } from "@/model/revision/diferencias";
import { Progreso } from "@/ui/shared/progreso";
import { Seccion } from "./seccion";
import { enumerar, enumerarCarreras, enumerarComisiones } from "./textos";

type Paso = "decidir" | "elegir-grafia" | "despues";

export function GrafiasDudosas({
  grafias,
  onDecidir,
  onDeshacer
}: {
  grafias: GrafiasEnRevision[];
  onDecidir: (grafias: [string, string], conservada: string | null) => void;
  onDeshacer: (grafias: [string, string]) => void;
}) {
  return (
    <Seccion
      titulo="Posible error en el nombre SIU"
      contador={
        <Progreso
          resueltos={
            grafias.filter(
              (g) => g.decision && !g.vinculosEnConflicto.length && !g.contradiceOtraDecision
            ).length
          }
          total={grafias.length}
        />
      }
    >
      <ul className="space-y-3">
        {grafias.map((dudosas) => {
          const [a, b] = dudosas.grafias;
          const nombres: [string, string] = [a.nombreSiu, b.nombreSiu];
          return (
            <ParDeGrafias
              key={claveGrafias(nombres)}
              dudosas={dudosas}
              onDecidir={(conservada) => onDecidir(nombres, conservada)}
              onDeshacer={() => onDeshacer(nombres)}
            />
          );
        })}
      </ul>
    </Seccion>
  );
}

function ParDeGrafias({
  dudosas,
  onDecidir,
  onDeshacer
}: {
  dudosas: GrafiasEnRevision;
  onDecidir: (conservada: string | null) => void;
  onDeshacer: () => void;
}) {
  const [a, b] = dudosas.grafias;
  const [letrasA, letrasB] = compararGrafias(a.nombreSiu, b.nombreSiu);
  return (
    <li className="space-y-3 rounded-lg border border-stone-200 p-3 text-sm text-stone-600">
      <p>Publicadas en {enumerarComisiones(dudosas.comisiones)}</p>
      <ul className="grid gap-3 sm:grid-cols-2">
        <Grafia grafia={a} letras={letrasA} />
        <Grafia grafia={b} letras={letrasB} />
      </ul>
      {dudosas.colegasEnComun.length > 0 && (
        <p>
          Colegas en común: <NombreSiu>{enumerar(dudosas.colegasEnComun)}</NombreSiu>
        </p>
      )}
      {dudosas.aparecenJuntas && (
        <p className="text-stone-900">
          Las dos grafías figuran en la misma lista. Pueden ser personas distintas.
        </p>
      )}
      <div aria-live="polite">
        {dudosas.decision ? (
          <DecisionTomada
            dudosas={dudosas}
            conservada={dudosas.decision.conservada}
            onDeshacer={onDeshacer}
          />
        ) : (
          <DecisionPendiente nombres={[a.nombreSiu, b.nombreSiu]} onDecidir={onDecidir} />
        )}
      </div>
    </li>
  );
}

function Grafia({ grafia, letras }: { grafia: GrafiaEnRevision; letras: Segmento[] }) {
  const { carreras, roles, vinculo } = grafia;
  return (
    <li className="min-w-0 space-y-0.5">
      <p className="text-base tracking-tight wrap-anywhere text-stone-900">
        {letras.map(({ texto, esDiferencia }, i) =>
          esDiferencia ? (
            <mark key={i} className="rounded bg-fiuba/20 px-0.5 font-medium text-stone-900">
              {texto}
            </mark>
          ) : (
            texto
          )
        )}
      </p>
      <p>{enumerarCarreras(carreras)}</p>
      {roles.length > 0 && <p>{roles.join(" · ")}</p>}
      <p className="flex items-center gap-1.5">
        <Link size={14} aria-hidden="true" className="shrink-0 text-stone-400" />
        {vinculo ? `Vinculada con ${vinculo.nombre}` : "Sin vínculo en la materia"}
      </p>
    </li>
  );
}

function DecisionPendiente({
  nombres,
  onDecidir
}: {
  nombres: [string, string];
  onDecidir: (conservada: string | null) => void;
}) {
  const [paso, setPaso] = useState<Paso>("decidir");

  if (paso === "despues") {
    return (
      <Acciones texto="Quedó para después. La materia sigue pendiente.">
        <button type="button" className="boton-secundario" onClick={() => setPaso("decidir")}>
          Decidir ahora
        </button>
      </Acciones>
    );
  }
  if (paso === "elegir-grafia") {
    return (
      <Acciones texto="¿Cuál conservamos como nombre SIU?">
        {nombres.map((nombre) => (
          <button
            key={nombre}
            type="button"
            className="boton-secundario"
            onClick={() => onDecidir(nombre)}
          >
            {nombre}
          </button>
        ))}
        <button
          type="button"
          className="boton px-2 py-1 text-stone-600 hover:text-stone-900"
          onClick={() => setPaso("decidir")}
        >
          Volver
        </button>
      </Acciones>
    );
  }
  return (
    <Acciones texto="¿Son la misma persona?">
      <button type="button" className="boton-secundario" onClick={() => setPaso("elegir-grafia")}>
        Es la misma persona
      </button>
      <button type="button" className="boton-secundario" onClick={() => onDecidir(null)}>
        Son personas distintas
      </button>
      <button
        type="button"
        className="boton px-2 py-1 text-stone-600 hover:text-stone-900"
        onClick={() => setPaso("despues")}
      >
        Revisar después
      </button>
    </Acciones>
  );
}

function DecisionTomada({
  dudosas: { grafias, vinculosEnConflicto, contradiceOtraDecision },
  conservada,
  onDeshacer
}: {
  dudosas: GrafiasEnRevision;
  conservada: string | null;
  onDeshacer: () => void;
}) {
  const problema = vinculosEnConflicto.length
    ? `Las grafías ya tienen vínculos con docentes distintos: ${enumerar(vinculosEnConflicto.map((v) => v.docente.nombre))}. La materia queda pendiente hasta que corrijas los vínculos en la base. El actualizador no reasigna las reseñas por su cuenta.`
    : contradiceOtraDecision
      ? "Otras decisiones de esta materia asignan ambas grafías a la misma persona. Deshacé la que no corresponda."
      : null;
  const elegida = grafias.find(
    (g) => conservada !== null && normalizarNombre(g.nombreSiu) === normalizarNombre(conservada)
  );
  return (
    <div className="space-y-2">
      <Acciones
        texto={
          <span className="flex items-center gap-1.5 text-stone-900">
            <Check size={16} aria-hidden="true" className="shrink-0 text-green-700" />
            <span>
              {conservada === null ? (
                "Son personas distintas. Elegí un docente distinto para cada grafía."
              ) : (
                <>
                  Es la misma persona. Conservamos{" "}
                  <NombreSiu>{elegida?.nombreSiu ?? conservada}</NombreSiu>.
                </>
              )}
            </span>
          </span>
        }
      >
        <button type="button" className="boton-secundario" onClick={onDeshacer}>
          <Undo size={16} aria-hidden="true" className="shrink-0 text-stone-500" />
          Deshacer
        </button>
      </Acciones>
      {problema && (
        <p className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-amber-900">
          <AlertTriangle size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-amber-500" />
          {problema}
        </p>
      )}
    </div>
  );
}

function Acciones({ texto, children }: { texto: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="mr-auto min-w-0 font-medium text-stone-900">{texto}</div>
      {children}
    </div>
  );
}

function NombreSiu({ children }: { children: ReactNode }) {
  return <span className="tracking-tight wrap-anywhere text-stone-900">{children}</span>;
}
