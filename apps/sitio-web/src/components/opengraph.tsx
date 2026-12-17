import { cacheLife } from "next/cache";
import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";

export const TAMANO_IMAGEN = { width: 1200, height: 630 };

const COLOR = {
  fiuba: "#0188cc",
  fiubaOscuro: "#00649a",
  stone900: "#1c1917"
};

type Materia = { codigo: string; nombre: string };

function Logo({ tamano }: { tamano: number }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        width: tamano,
        height: tamano,
        borderRadius: tamano * 0.2,
        border: `${tamano * 0.05}px solid ${COLOR.fiubaOscuro}`,
        boxShadow: `0 ${tamano * 0.1}px 0 ${COLOR.fiubaOscuro}`,
        backgroundColor: COLOR.fiuba,
        color: "white",
        fontSize: tamano * 0.5,
        fontWeight: 600,
        letterSpacing: "-0.05em"
      }}
    >
      FR
    </div>
  );
}

function Inicio() {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 36 }}>
      <Logo tamano={128} />
      <span style={{ fontSize: 112, letterSpacing: "-0.04em" }}>FIUBA Reviews</span>
    </div>
  );
}

function DetalleMateria({ codigo, nombre }: Materia) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        width: "100%",
        height: "100%",
        padding: 72
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
        <Logo tamano={60} />
        <span style={{ fontSize: 36, letterSpacing: "-0.025em" }}>FIUBA Reviews</span>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <span style={{ fontFamily: "Geist Mono", fontSize: 48, letterSpacing: "-0.02em" }}>
          {codigo}
        </span>
        <span
          style={{
            fontSize: nombre.length > 50 ? 64 : 80,
            lineHeight: 1.1,
            letterSpacing: "-0.035em",
            textWrap: "balance"
          }}
        >
          {nombre}
        </span>
      </div>
    </div>
  );
}

/** Se lee en el build para que la imagen se pueda prerenderizar. */
async function cargarFuentes() {
  "use cache";
  cacheLife("max");

  const archivos = [
    "@fontsource/geist/files/geist-latin-500-normal.woff",
    "@fontsource/geist/files/geist-latin-600-normal.woff",
    "@fontsource/geist-mono/files/geist-mono-latin-500-normal.woff"
  ];
  // La caché no serializa `Buffer`, pero sí `ArrayBuffer`.
  return Promise.all(
    archivos.map(async (archivo) => {
      const { buffer, byteOffset, byteLength } = await readFile(new URL(archivo, import.meta.url));
      return buffer.slice(byteOffset, byteOffset + byteLength) as ArrayBuffer;
    })
  );
}

export async function crearImagenOpenGraph(materia?: Materia) {
  const [geist, geistSemibold, geistMono] = await cargarFuentes();

  return new ImageResponse(
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        width: "100%",
        height: "100%",
        backgroundColor: "white",
        color: COLOR.stone900,
        fontFamily: "Geist",
        fontWeight: 500
      }}
    >
      {materia ? <DetalleMateria {...materia} /> : <Inicio />}
    </div>,
    {
      ...TAMANO_IMAGEN,
      fonts: [
        { name: "Geist", data: geist, weight: 500, style: "normal" },
        { name: "Geist", data: geistSemibold, weight: 600, style: "normal" },
        { name: "Geist Mono", data: geistMono, weight: 500, style: "normal" }
      ]
    }
  );
}
