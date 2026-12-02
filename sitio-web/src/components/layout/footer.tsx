import type { ReactNode } from "react";
import { ArrowUpRight, Mail, Star } from "@withicons/react/line";
import Image from "next/image";
import githubLogo from "@/assets/github.svg";
import linkedinLogo from "@/assets/linkedin.svg";
import { env } from "@/env";

const FORMATO_ESTRELLAS = new Intl.NumberFormat("es-AR");

/* Se obtiene en el build (ver `next.config.ts`); vacío si falló la API de GitHub. */
const ESTRELLAS = process.env.ESTRELLAS_GITHUB ? Number(process.env.ESTRELLAS_GITHUB) : null;

const CONTACTOS: { label: string; href: string; icono: ReactNode; conEstrellas?: boolean }[] = [
  {
    label: "GitHub",
    href: `https://github.com/${env.NEXT_PUBLIC_CONTACTO_GITHUB}`,
    icono: <Image src={githubLogo} alt="" aria-hidden="true" className="size-4.5" />,
    conEstrellas: true
  },
  {
    label: "LinkedIn",
    href: `https://www.linkedin.com/in/${env.NEXT_PUBLIC_CONTACTO_LINKEDIN}`,
    icono: <Image src={linkedinLogo} alt="" aria-hidden="true" className="size-4.5" />
  }
];

export function Footer({ className = "" }: { className?: string }) {
  return (
    <footer className={`border-t border-stone-300 pb-[env(safe-area-inset-bottom)] ${className}`}>
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-6 sm:flex-row sm:items-center sm:justify-between md:px-6">
        <p className="text-sm text-stone-500">FIUBA Reviews</p>
        <ul aria-label="Contacto" className="-mx-3 flex flex-wrap items-center gap-1 sm:mx-0">
          <li className="flex items-center gap-1.5 px-3 py-1.5 text-sm text-stone-600">
            <Mail size={18} aria-hidden="true" />
            <span className="select-all">{env.NEXT_PUBLIC_CONTACTO_EMAIL}</span>
          </li>
          {CONTACTOS.map((contacto) => (
            <li key={contacto.label}>
              <a
                href={contacto.href}
                target="_blank"
                rel="noopener noreferrer"
                className="boton-terciario"
              >
                {contacto.icono}
                {contacto.label}
                {contacto.conEstrellas && ESTRELLAS !== null && (
                  <span className="flex items-center gap-0.5 text-stone-500 tabular-nums">
                    <Star size={14} aria-hidden="true" />
                    {FORMATO_ESTRELLAS.format(ESTRELLAS)}
                    <span className="sr-only"> estrellas</span>
                  </span>
                )}
                <ArrowUpRight size={14} aria-hidden="true" className="text-stone-400" />
              </a>
            </li>
          ))}
        </ul>
      </div>
    </footer>
  );
}
