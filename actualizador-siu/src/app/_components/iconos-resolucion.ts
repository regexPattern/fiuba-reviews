import type { Resolucion } from "@/lib/ofertas";
import { CheckCheck, GitCompare, GitFork, Sprout } from "@withicons/react/plush";

export const ICONOS_RESOLUCION = {
  "oferta-mas-reciente": Sprout,
  coincidentes: CheckCheck,
  union: GitFork,
  discrepancias: GitCompare
} satisfies Record<Resolucion, typeof Sprout>;
