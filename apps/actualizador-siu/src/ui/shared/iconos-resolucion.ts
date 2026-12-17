import type { Resolucion } from "@/model/ofertas";
import { GitCompare, GitFork } from "@withicons/react/line";
import { CheckCheck, Sprout } from "@withicons/react/plush";

export const ICONOS_RESOLUCION = {
  unica: Sprout,
  iguales: CheckCheck,
  union: GitFork,
  conflicto: GitCompare
} satisfies Record<Resolucion, typeof Sprout>;
