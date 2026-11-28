export const TEMAS = ["sistema", "claro", "oscuro"] as const;

export type Tema = (typeof TEMAS)[number];

export const CLAVE_TEMA = "tema";

/** Indica si `valor` es un tema válido. */
export function esTema(valor: unknown): valor is Tema {
  return TEMAS.includes(valor as Tema);
}

/** Aplica el tema al `<html>` con la clase `dark`, resolviendo `sistema` según el SO. */
export function aplicarTema(tema: Tema) {
  const esOscuro =
    tema === "oscuro" ||
    (tema === "sistema" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", esOscuro);
}

/*
 * Se ejecuta en el `<head>` antes del primer pintado, así la página no arranca clara y después
 * cambia a oscura. Repite la lógica de `aplicarTema` porque corre antes de que cargue el bundle.
 */
export const SCRIPT_TEMA = `try {
  var tema = localStorage.getItem("${CLAVE_TEMA}");
  var esOscuro = tema === "oscuro" || (tema !== "claro" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", esOscuro);
} catch (e) {}`;
