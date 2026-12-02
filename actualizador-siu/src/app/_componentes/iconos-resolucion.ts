import type { Resolucion } from "@/lib/ofertas";
import { AlertTriangle, CheckCheck, Layers, Sprout } from "@withicons/react/line";

export const ICONOS_RESOLUCION = {
  "oferta-mas-reciente": Sprout,
  coincidentes: CheckCheck,
  union: Layers,
  discrepancias: AlertTriangle
} satisfies Record<Resolucion, typeof Sprout>;
