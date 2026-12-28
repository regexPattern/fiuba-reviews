import type { DestinoTransferencia, TransferenciaVinculo } from "@/model/revision/revision";
import { AlertTriangle } from "@withicons/react/line";

function textoDocente({ nombre, codigoMateria }: DestinoTransferencia) {
  return codigoMateria ? `${nombre} (${codigoMateria})` : nombre;
}

function NombreDocente({ nombre, codigoMateria }: DestinoTransferencia) {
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

export function describirTransferencia({ anterior, destino }: TransferenciaVinculo) {
  const recibido = anterior.recibidoDesdeVinculo;
  const aviso = `${anterior.nombre} pierde el vínculo, que pasa a ${textoDocente(destino)}.`;
  return recibido
    ? `${aviso} Podés reasignar ${plural(recibido.comentarios, "comentario", "comentarios")} y ${plural(recibido.calificaciones, "calificación", "calificaciones")}.`
    : aviso;
}

const FORMATO_FECHA = new Intl.DateTimeFormat("es-AR", { dateStyle: "long" });

export function ReasignarDocente({
  transferencia,
  onCambiar
}: {
  transferencia: TransferenciaVinculo;
  onCambiar: (esReasignado: boolean) => void;
}) {
  const { anterior, destino, reasignar } = transferencia;
  const recibido = anterior.recibidoDesdeVinculo;
  return (
    <section className="space-y-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
      <p className="flex items-start gap-2 font-medium">
        <AlertTriangle size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-amber-500" />
        <span>
          <NombreDocente {...anterior} /> pierde el vínculo con este nombre SIU. El vínculo pasa a{" "}
          <NombreDocente {...destino} />.
        </span>
      </p>
      <label className="flex items-start gap-2 pl-6 text-stone-700">
        <input
          type="checkbox"
          className="mt-1 accent-fiuba"
          checked={reasignar}
          onChange={(e) => onCambiar(e.target.checked)}
        />
        <span>
          Reasignar a <NombreDocente {...destino} /> las reseñas que recibió {anterior.nombre} desde
          que se vinculó
          {recibido ? (
            <>
              {" "}
              el {FORMATO_FECHA.format(new Date(`${recibido.desde}T00:00`))}:{" "}
              <strong className="font-medium text-stone-900">
                {plural(recibido.comentarios, "comentario", "comentarios")} y{" "}
                {plural(recibido.calificaciones, "calificación", "calificaciones")}
              </strong>
            </>
          ) : null}
          . {anterior.nombre} conserva las reseñas anteriores.
        </span>
      </label>
    </section>
  );
}
