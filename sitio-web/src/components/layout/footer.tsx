import type { ReactNode } from "react";
import { ArrowUpRight } from "@withicons/react/line";
import Image from "next/image";
import githubLogo from "@/assets/github.svg";
import linkedinLogo from "@/assets/linkedin.svg";
import { env } from "@/env";

const CONTACTOS: { label: string; href: string; icono: ReactNode }[] = [
  {
    label: "GitHub",
    href: `https://github.com/${env.NEXT_PUBLIC_CONTACTO_GITHUB}`,
    icono: <Image src={githubLogo} alt="" aria-hidden="true" className="size-[18px]" />
  },
  {
    label: "LinkedIn",
    href: `https://www.linkedin.com/in/${env.NEXT_PUBLIC_CONTACTO_LINKEDIN}`,
    icono: <Image src={linkedinLogo} alt="" aria-hidden="true" className="size-[18px]" />
  }
];

export function Footer({ className = "" }: { className?: string }) {
  return (
    <footer className={`border-t border-stone-300 pb-[env(safe-area-inset-bottom)] ${className}`}>
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-6 sm:flex-row sm:items-center sm:justify-between md:px-6">
        <p className="text-sm text-stone-500">FIUBA Reviews</p>
        <ul aria-label="Contacto" className="-mx-3 flex flex-wrap items-center gap-1 sm:mx-0">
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
                <ArrowUpRight size={14} aria-hidden="true" className="text-stone-400" />
              </a>
            </li>
          ))}
        </ul>
      </div>
    </footer>
  );
}
