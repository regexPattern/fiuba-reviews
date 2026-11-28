"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const PAGINAS = [{ href: "/", label: "Inicio" }] as const;

export function Navegacion() {
  const pathname = usePathname();

  return (
    <ul className="hidden items-center gap-1 sm:flex">
      {PAGINAS.map(({ href, label }) => (
        <li key={href}>
          <Link
            href={href}
            aria-current={pathname === href ? "page" : undefined}
            className="boton-terciario h-9 aria-[current=page]:font-medium aria-[current=page]:text-stone-900"
          >
            {label}
          </Link>
        </li>
      ))}
    </ul>
  );
}
