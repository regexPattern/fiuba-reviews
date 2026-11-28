"use client";

import type { Route } from "next";
import type { ReactNode } from "react";
import { ChartBar, Compass, UserHeart, Home } from "@withicons/react/line";
import Link from "next/link";
import { env } from "@/env";
import { ItemMenuHeader, MenuHeader } from "./menu-header";

type Pagina = { label: string; icono: ReactNode } & (
  | { href: Route; esExterna?: false }
  | { href: string; esExterna: true }
);

const PAGINAS: Pagina[] = [
  {
    href: "/",
    label: "Inicio",
    icono: <Home size={18} aria-hidden="true" className="text-fiuba" />
  },
  {
    href: "/planes",
    label: "Colaborar",
    icono: <UserHeart size={18} aria-hidden="true" className="text-emerald-600" />
  },
  {
    href: env.NEXT_PUBLIC_URL_ESTADISTICAS,
    label: "Estadísticas",
    icono: <ChartBar size={18} aria-hidden="true" className="text-violet-600" />,
    esExterna: true
  }
];

export function Navegacion() {
  return (
    <MenuHeader
      label="Navegación"
      icono={<Compass size={18} aria-hidden="true" className="text-stone-500" />}
    >
      {PAGINAS.map((pagina) => (
        <ItemMenuHeader
          key={pagina.href}
          label={pagina.label}
          icono={pagina.icono}
          esExterno={pagina.esExterna}
          {...(pagina.esExterna ? { href: pagina.href } : { render: <Link href={pagina.href} /> })}
        />
      ))}
    </MenuHeader>
  );
}
