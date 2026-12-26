import type { AvisoRevision, AvisoRevisionDe, ComisionCitada } from "@/model/preparacion/avisos";
import type { ReactNode } from "react";
import { InfoCircle } from "@withicons/react/line";
import { Desplegable, Seccion } from "./seccion";
import { describirComision, enumerar, enumerarCarreras, enumerarComisiones } from "./textos";

const MAXIMO_DESPLEGADOS = 3;

type Presentacion<Tipo extends AvisoRevision["tipo"]> = {
  titulo: string;
  explicacion?: string;
  Detalle: (props: { aviso: AvisoRevisionDe<Tipo> }) => ReactNode;
};

const PRESENTACIONES: { [Tipo in AvisoRevision["tipo"]]: Presentacion<Tipo> } = {
  "cambio-de-comision": {
    titulo: "Posible cambio de comisión",
    explicacion:
      "Según la carrera, el docente figura en una comisión o en la otra. La unión lo mantiene en todas.",
    Detalle: CambioDeComision
  },
  "identidad-dudosa": {
    titulo: "Comisiones que quizás no sean la misma",
    explicacion: "Comparten el nombre, así que revisá si corresponde tratarlas como una sola.",
    Detalle: IdentidadDudosa
  },
  "posible-correspondencia": {
    titulo: "Posible correspondencia entre comisiones",
    explicacion: "Coincide el número y cambia el resto del nombre.",
    Detalle: PosibleCorrespondencia
  },
  "estructura-distinta": {
    titulo: "Subcomisiones publicadas de distinta forma",
    Detalle: EstructuraDistinta
  },
  "faltan-docentes": { titulo: "Faltan docentes", Detalle: FaltanDocentes },
  "por-designar": {
    titulo: "El SIU indica que falta designar a un docente",
    Detalle: PorDesignar
  },
  "posible-cupo-internacional": {
    titulo: "Posible cupo internacional para la misma cursada",
    explicacion: "Coinciden los horarios y parte de los docentes. Las cátedras quedan separadas.",
    Detalle: PosibleVariante
  },
  "posible-inscripcion-comun": {
    titulo: "Posible inscripción común a varias comisiones",
    explicacion:
      "No tiene horario definido y reúne a docentes de comisiones distintas. Las cátedras quedan separadas.",
    Detalle: PosibleVariante
  },
  "roles-distintos": {
    titulo: "Roles distintos según la carrera",
    explicacion: "Usamos el de mayor prioridad.",
    Detalle: RolesDistintos
  },
  "rol-desconocido": {
    titulo: "Roles que no reconocemos",
    explicacion: "Si el docente ya tiene un rol registrado en la cátedra, se conserva.",
    Detalle: RolDesconocido
  }
};

export function Avisos({ avisos }: { avisos: AvisoRevision[] }) {
  const porTipo = Map.groupBy(avisos, (a) => a.tipo);
  return (
    <Seccion
      titulo="Avisos"
      contador={
        <>
          <span className="font-mono text-base font-normal tracking-normal text-stone-500 tabular-nums">
            {avisos.length}
          </span>
          <InfoCircle size={22} aria-hidden="true" className="shrink-0 text-stone-400" />
        </>
      }
    >
      <p className="text-sm text-stone-500">
        Son informativos: no cambian las cátedras ni impiden actualizar la materia.
      </p>
      {[...porTipo].map(([tipo, grupo]) => (
        <Desplegable
          key={tipo}
          estaAbierto={avisos.length <= MAXIMO_DESPLEGADOS}
          titulo={
            <>
              {PRESENTACIONES[tipo].titulo}
              <span className="font-mono font-normal text-stone-500 tabular-nums">
                {grupo.length}
              </span>
            </>
          }
        >
          {PRESENTACIONES[tipo].explicacion && (
            <p className="pb-2 text-sm text-stone-500">{PRESENTACIONES[tipo].explicacion}</p>
          )}
          <ul className="space-y-3 text-sm wrap-anywhere text-stone-600">
            {grupo.map((aviso, i) => (
              <li key={i} className="space-y-0.5">
                <DetalleAviso aviso={aviso} />
              </li>
            ))}
          </ul>
        </Desplegable>
      ))}
    </Seccion>
  );
}

function DetalleAviso<Tipo extends AvisoRevision["tipo"]>({
  aviso
}: {
  aviso: AvisoRevisionDe<Tipo>;
}) {
  const { Detalle } = PRESENTACIONES[aviso.tipo as Tipo];
  return <Detalle aviso={aviso} />;
}

function CambioDeComision({
  aviso: { nombreSiu, ubicaciones, superposiciones }
}: {
  aviso: AvisoRevisionDe<"cambio-de-comision">;
}) {
  return (
    <>
      <p className="text-base tracking-tight text-stone-900">{nombreSiu}</p>
      {superposiciones.length > 0 && (
        <p className="text-amber-800">Se superponen los horarios: {enumerar(superposiciones)}.</p>
      )}
      <ul>
        {ubicaciones.map(({ comision, carreras }) => (
          <li key={comision}>
            {describirComision(comision)} según {enumerarCarreras(carreras)}
          </li>
        ))}
      </ul>
    </>
  );
}

function IdentidadDudosa({
  aviso: { motivo, versiones }
}: {
  aviso: AvisoRevisionDe<"identidad-dudosa">;
}) {
  return (
    <>
      <p className="text-stone-900">
        {motivo === "repetida"
          ? "Una misma carrera la publica más de una vez con diferencias."
          : "Los horarios no coinciden entre las carreras."}
      </p>
      <ul className="space-y-1">
        {versiones.map(({ nombre, carrera, horarios, docentes }, i) => (
          <li key={i}>
            <span className="text-stone-900">{nombre}</span> según {enumerarCarreras([carrera])} ·{" "}
            {horarios.length ? enumerar(horarios) : "sin horario definido"}
            <ListaDocentes docentes={docentes} />
          </li>
        ))}
      </ul>
    </>
  );
}

function PosibleCorrespondencia({
  aviso: { comisiones, estanAgrupadas }
}: {
  aviso: AvisoRevisionDe<"posible-correspondencia">;
}) {
  return (
    <>
      <p className="text-stone-900">
        {estanAgrupadas
          ? "Tienen los mismos docentes, así que ya forman una sola cátedra."
          : "Tienen docentes distintos, así que forman cátedras separadas."}
      </p>
      <ul className="space-y-1">
        {comisiones.map((comision) => (
          <Citada key={comision.nombre} comision={comision} />
        ))}
      </ul>
    </>
  );
}

function EstructuraDistinta({
  aviso: { comision, anidadaEn, separadaEn, subcomisiones }
}: {
  aviso: AvisoRevisionDe<"estructura-distinta">;
}) {
  return (
    <p>
      {enumerarCarreras(anidadaEn)} {anidadaEn.length === 1 ? "agrupa" : "agrupan"}{" "}
      {enumerarComisiones(subcomisiones)} dentro de {describirComision(comision)}.{" "}
      {enumerarCarreras(separadaEn)} {separadaEn.length === 1 ? "las publica" : "las publican"} por
      separado.
    </p>
  );
}

function FaltanDocentes({
  aviso: { comision, subcomision, quedaVacia }
}: {
  aviso: AvisoRevisionDe<"faltan-docentes">;
}) {
  return (
    <>
      <p className="text-stone-900">
        Falta la lista de docentes de «{subcomision ?? comision}»
        {subcomision && `, en ${describirComision(comision)}`}.
      </p>
      <p>
        {quedaVacia
          ? "Como no figura nadie más, la comisión no aporta ninguna cátedra."
          : "La cátedra incluye a quienes figuran en las demás subcomisiones."}
      </p>
    </>
  );
}

function PorDesignar({ aviso: { texto, comisiones } }: { aviso: AvisoRevisionDe<"por-designar"> }) {
  return (
    <p>
      «{texto}» en {enumerarComisiones(comisiones)}
    </p>
  );
}

function PosibleVariante({
  aviso: { variante, otras }
}: {
  aviso: AvisoRevisionDe<"posible-cupo-internacional" | "posible-inscripcion-comun">;
}) {
  return (
    <ul className="space-y-1">
      {[variante, ...otras].map((comision) => (
        <Citada key={comision.nombre} comision={comision} />
      ))}
    </ul>
  );
}

function RolesDistintos({
  aviso: { nombreSiu, comision, roles }
}: {
  aviso: AvisoRevisionDe<"roles-distintos">;
}) {
  return (
    <>
      <p>
        <span className="text-base tracking-tight text-stone-900">{nombreSiu}</span> en{" "}
        {describirComision(comision)}
      </p>
      <ul>
        {roles.map(({ rol, carreras }) => (
          <li key={rol}>
            {rol} según {enumerarCarreras(carreras)}
          </li>
        ))}
      </ul>
    </>
  );
}

function RolDesconocido({
  aviso: { nombreSiu, roles }
}: {
  aviso: AvisoRevisionDe<"rol-desconocido">;
}) {
  return (
    <p>
      <span className="text-base tracking-tight text-stone-900">{nombreSiu}</span> figura como{" "}
      {enumerar(roles.map((r) => `«${r}»`))}
    </p>
  );
}

function Citada({ comision: { nombre, carreras, docentes } }: { comision: ComisionCitada }) {
  return (
    <li>
      <span className="text-stone-900">{nombre}</span> según {enumerarCarreras(carreras)}
      <ListaDocentes docentes={docentes} />
    </li>
  );
}

function ListaDocentes({ docentes }: { docentes: string[] }) {
  return (
    <span className="block text-stone-500">
      {docentes.length ? docentes.join(", ") : "Sin docentes"}
    </span>
  );
}
