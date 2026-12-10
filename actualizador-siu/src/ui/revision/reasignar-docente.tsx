import type { Candidato, DocenteRegistrado } from "@/model/docentes";
import { AlertTriangle } from "@withicons/react/line";
import { DOCENTE_NUEVO } from "@/model/revision/puntuacion";

type Destino = { nombre: string; codigoMateria?: string };

/**
 * Devuelve el docente elegido, o `null` si la elección no le saca el vínculo al anterior. El
 * docente nuevo no tiene `codigoMateria`.
 */
export function destinoReasignacion(
  anterior: DocenteRegistrado | undefined,
  valor: string,
  candidatos: Candidato[]
): Destino | null {
  if (!anterior || !valor || valor === anterior.codigo) return null;
  if (valor === DOCENTE_NUEVO) return { nombre: "el docente nuevo" };
  return candidatos.find((c) => c.codigo === valor) ?? null;
}

function textoDocente({ nombre, codigoMateria }: Destino) {
  return codigoMateria ? `${nombre} (${codigoMateria})` : nombre;
}

function NombreDocente({ nombre, codigoMateria }: Destino) {
  return (
    <>
      {nombre}
      {codigoMateria && (
        <>
          {" "}
          (<span className="font-mono">{codigoMateria}</span>)
        </>
      )}
    </>
  );
}

function plural(n: number, singular: string, plural: string) {
  return `${n} ${n === 1 ? singular : plural}`;
}

/** Devuelve el aviso de la transferencia con lo que se le pasaría al elegido. */
export function describirTransferencia(anterior: DocenteRegistrado, destino: Destino) {
  const recibido = anterior.recibidoDesdeVinculo;
  const aviso = `${anterior.nombre} pierde el vínculo, que pasa a ${textoDocente(destino)}.`;
  return recibido
    ? `${aviso} Se pueden transferir ${plural(recibido.comentarios, "comentario", "comentarios")} y ${plural(recibido.calificaciones, "calificación", "calificaciones")}.`
    : aviso;
}

const FORMATO_FECHA = new Intl.DateTimeFormat("es-AR", { dateStyle: "long" });

/**
 * Avisa que la elección le saca el vínculo al docente anterior y decide si al aplicar se le pasa
 * al elegido lo que el anterior recibió desde que se vinculó con el nombre del SIU.
 */
export function ReasignarDocente({
  anterior,
  destino,
  esReasignado,
  onCambiar
}: {
  anterior: DocenteRegistrado;
  destino: Destino;
  esReasignado: boolean;
  onCambiar: (esReasignado: boolean) => void;
}) {
  const recibido = anterior.recibidoDesdeVinculo;
  return (
    <section className="space-y-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
      <p className="flex items-start gap-2 font-medium">
        <AlertTriangle size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-amber-500" />
        <span>
          <NombreDocente {...anterior} /> pierde el vínculo con este nombre del SIU, que pasa a{" "}
          <NombreDocente {...destino} />.
        </span>
      </p>
      <label className="flex items-start gap-2 pl-6 text-stone-700">
        <input
          type="checkbox"
          className="mt-1 accent-fiuba"
          checked={esReasignado}
          onChange={(e) => onCambiar(e.target.checked)}
        />
        <span>
          Pasarle a <NombreDocente {...destino} /> lo que {anterior.nombre} recibió desde que se
          vinculó
          {recibido ? (
            <>
              {" "}
              ({FORMATO_FECHA.format(new Date(`${recibido.desde}T00:00`))}):{" "}
              <strong className="font-medium text-stone-900">
                {plural(recibido.comentarios, "comentario", "comentarios")} y{" "}
                {plural(recibido.calificaciones, "calificación", "calificaciones")}
              </strong>
            </>
          ) : null}
          . Lo anterior al vínculo queda en {anterior.nombre}.
        </span>
      </label>
    </section>
  );
}
