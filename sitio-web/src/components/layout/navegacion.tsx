"use client";

import type { Route } from "next";
import type { ReactNode } from "react";
import "@withicons/motion/motion.css";
import { ChartBar, Compass, Home, Megaphone } from "@withicons/react/line";
import Link from "next/link";
import { env } from "@/env";
import { GrupoMenuHeader, ItemMenuHeader, MenuHeader } from "./menu-header";

type Pagina = { label: string; icono: ReactNode } & (
  | { href: Route; esExterna?: false }
  | { href: string; esExterna: true }
);

const SECCIONES: { label: string; paginas: Pagina[] }[] = [
  {
    label: "Navegación",
    paginas: [
      {
        href: "/",
        label: "Inicio",
        icono: <Home size={18} aria-hidden="true" className="text-stone-500" />
      },
      {
        href: env.NEXT_PUBLIC_POSTHOG_URL_ESTADISTICAS,
        label: "Estadísticas",
        icono: <ChartBar size={18} aria-hidden="true" className="text-stone-500" />,
        esExterna: true
      }
    ]
  },
  {
    label: "Colaborar",
    paginas: [
      {
        href: "/planes",
        label: "Ofertas de comisiones",
        icono: <Megaphone size={18} aria-hidden="true" className="text-stone-500" />
      }
    ]
  }
];

export function Navegacion() {
  return (
    <MenuHeader
      label="Navegación"
      icono={
        <Compass size={18} aria-hidden="true" className="wm wm-hover wm-p-tilt text-stone-500" />
      }
    >
      {SECCIONES.map((seccion) => (
        <GrupoMenuHeader key={seccion.label} label={seccion.label}>
          {seccion.paginas.map((pagina) => (
            <ItemMenuHeader
              key={pagina.href}
              label={pagina.label}
              icono={pagina.icono}
              esExterno={pagina.esExterna}
              {...(pagina.esExterna
                ? { href: pagina.href }
                : { render: <Link href={pagina.href} /> })}
            />
          ))}
        </GrupoMenuHeader>
      ))}
    </MenuHeader>
  );
}
