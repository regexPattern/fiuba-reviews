"use client";

import type { ReactNode } from "react";
import { ArrowUpRight, Check, Copy, Mail } from "@withicons/react/line";
import Image from "next/image";
import { useEffect, useState } from "react";
import githubLogo from "@/assets/github.svg";
import linkedinLogo from "@/assets/linkedin.svg";
import { env } from "@/env";

const DURACION_COPIADO_MS = 2000;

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
          <li>
            <BotonCopiarCorreo />
          </li>
        </ul>
      </div>
    </footer>
  );
}

function BotonCopiarCorreo() {
  const [estaCopiado, setEstaCopiado] = useState(false);

  useEffect(() => {
    if (!estaCopiado) return;
    const timeout = setTimeout(() => setEstaCopiado(false), DURACION_COPIADO_MS);
    return () => clearTimeout(timeout);
  }, [estaCopiado]);

  async function handleClick() {
    try {
      await navigator.clipboard.writeText(env.NEXT_PUBLIC_CONTACTO_CORREO);
      setEstaCopiado(true);
    } catch {
      /* Sin acceso al portapapeles se abre el cliente de correo. */
      window.location.href = `mailto:${env.NEXT_PUBLIC_CONTACTO_CORREO}`;
    }
  }

  return (
    <button
      type="button"
      aria-label="Copiar correo"
      onClick={handleClick}
      className="boton-terciario relative"
    >
      <Mail size={18} aria-hidden="true" className="text-amber-600" />
      <span aria-hidden="true" className="grid overflow-hidden">
        <span
          className={`col-start-1 row-start-1 transition-[translate,opacity] duration-200 ease-out motion-reduce:transition-none ${estaCopiado ? "-translate-y-full opacity-0" : ""}`}
        >
          {env.NEXT_PUBLIC_CONTACTO_CORREO}
        </span>
        <span
          className={`col-start-1 row-start-1 font-medium text-emerald-600 transition-[translate,opacity] duration-200 ease-out motion-reduce:transition-none ${estaCopiado ? "" : "translate-y-full opacity-0"}`}
        >
          ¡Copiado!
        </span>
      </span>
      {estaCopiado ? (
        <Check size={14} aria-hidden="true" className="text-emerald-600" />
      ) : (
        <Copy size={14} aria-hidden="true" className="text-stone-400" />
      )}
      <output className="sr-only">{estaCopiado ? "Correo copiado al portapapeles" : ""}</output>
    </button>
  );
}
