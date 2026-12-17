export function TextoAlternado({
  esAlternativo,
  texto,
  alternativo
}: {
  esAlternativo: boolean;
  texto: string;
  alternativo: string;
}) {
  return (
    <span className="grid">
      <span className={`col-start-1 row-start-1 ${esAlternativo ? "invisible" : ""}`}>{texto}</span>
      <span className={`col-start-1 row-start-1 ${esAlternativo ? "" : "invisible"}`}>
        {alternativo}
      </span>
    </span>
  );
}
