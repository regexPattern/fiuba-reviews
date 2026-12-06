import { AlertCircle, Play, Trash } from "@withicons/react/line";
import { descartarProgreso, useHayProgreso } from "../revision-guardada";
import { SpinnerCarga } from "../spinner-carga";
import { TextoAlternado } from "../texto-alternado";

export function Paso0({
  estaPreparando,
  error,
  onPreparar
}: {
  estaPreparando: boolean;
  error?: string;
  onPreparar: () => void;
}) {
  const hayProgreso = useHayProgreso();
  return (
    <main className="mx-auto w-full max-w-4xl space-y-4 px-6 pt-8">
      <header className="space-y-1">
        <h1 className="text-2xl/8 font-medium tracking-tight">
          Actualizador de oferta de comisiones
        </h1>
        <p className="text-stone-600">
          Esta herramienta toma las ofertas de comisiones que mandan los usuarios desde el SIU a
          través de FIUBA Reviews y actualiza la base de datos de FIUBA Reviews con la información
          más actual para cada materia. Para cada materia arma sus cátedras y vincula a los docentes
          con los que ya están registrados. Además, les asigna su código del SIU a las materias que
          todavía están sin identificar desde Dolly y las versiones anteriores de FIUBA Reviews.
        </p>
      </header>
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
      {hayProgreso && (
        <p className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-stone-600">
          Hay una revisión guardada: al preparar se retoma lo que siga valiendo.
          <button
            type="button"
            className="boton-secundario"
            disabled={estaPreparando}
            onClick={descartarProgreso}
          >
            <Trash size={16} aria-hidden="true" className="shrink-0" />
            Descartar
          </button>
        </p>
      )}
      {error && (
        <p role="alert" className="flex items-start gap-2 text-sm text-red-700">
          <AlertCircle size={18} aria-hidden="true" className="mt-px shrink-0" />
          <span className="min-w-0">{error}</span>
        </p>
      )}
    </main>
  );
}
