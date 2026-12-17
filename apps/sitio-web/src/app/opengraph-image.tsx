import { crearImagenOpenGraph, TAMANO_IMAGEN } from "@/components/opengraph";

export const alt = "FIUBA Reviews";
export const size = TAMANO_IMAGEN;
export const contentType = "image/png";

export default function Image() {
  return crearImagenOpenGraph();
}
