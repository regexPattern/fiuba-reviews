import { Play } from "@withicons/react/line";
import { SpinnerCarga } from "@/ui/shared/spinner-carga";
import { TextoAlternado } from "@/ui/shared/texto-alternado";

export function Inicio({
  estaPreparando,
  onPreparar
}: {
  estaPreparando: boolean;
  onPreparar: () => void;
}) {
  return (
    <main className="mx-auto w-full max-w-4xl space-y-4 px-6 pt-8">
      <div className="space-y-1">
        <h1 className="text-2xl/8 font-medium tracking-tight">Actualizador de ofertas del SIU</h1>
        <p className="text-stone-600">
          El actualizador usa las ofertas del SIU que los estudiantes mandan por FIUBA Reviews. Para
          cada materia, reúne las comisiones del cuatrimestre más reciente y arma las cátedras.
          Antes de guardar los cambios, revisá los vínculos entre los nombres SIU y los docentes
          registrados. También podés asignarles el código del SIU a las materias que quedaron sin
          identificar en Dolly o en versiones anteriores de FIUBA Reviews.
        </p>
      </div>

      <button
        type="button"
        disabled={estaPreparando}
        className="boton-primario disabled:pointer-events-none disabled:bg-stone-100 disabled:text-stone-400 disabled:[--relieve:var(--color-stone-300)]"
        onClick={onPreparar}
      >
        {estaPreparando ? (
          <SpinnerCarga />
        ) : (
          <Play size={16} aria-hidden="true" className="shrink-0" />
        )}
        <TextoAlternado
          esAlternativo={estaPreparando}
          texto="Preparar las ofertas"
          alternativo="Preparando…"
        />
      </button>
    </main>
  );
}
