import type { Resolucion } from "@/model/ofertas";
import { GitCompare, GitFork } from "@withicons/react/line";
import { CheckCheck, Sprout } from "@withicons/react/plush";

export const ICONOS_RESOLUCION = {
  "oferta-mas-reciente": Sprout,
  coincidentes: CheckCheck,
  union: GitFork,
  discrepancias: GitCompare
} satisfies Record<Resolucion, typeof Sprout>;
