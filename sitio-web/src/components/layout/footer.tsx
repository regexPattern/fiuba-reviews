"use client";

import type { ReactNode } from "react";
import { IconBrandGithub, IconBrandLinkedin } from "@tabler/icons-react";
import { Check, Copy, Mail } from "@withicons/react/line";
import { useEffect, useState } from "react";
import { env } from "@/env";

const DURACION_COPIADO_MS = 2000;

const CONTACTOS: { label: string; href: string; icono: ReactNode }[] = [
  {
    label: "GitHub",
    href: `https://github.com/${env.NEXT_PUBLIC_CONTACTO_GITHUB}`,
    icono: <IconBrandGithub size={18} aria-hidden="true" className="text-[#181717]" />
  },
  {
    label: "LinkedIn",
    href: `https://www.linkedin.com/in/${env.NEXT_PUBLIC_CONTACTO_LINKEDIN}`,
    icono: <IconBrandLinkedin size={18} aria-hidden="true" className="text-[#0a66c2]" />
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
      className="boton-terciario"
    >
      <Mail size={18} aria-hidden="true" className="text-amber-600" />
      Correo
      {estaCopiado ? (
        <Check size={14} aria-hidden="true" className="text-emerald-600" />
      ) : (
        <Copy size={14} aria-hidden="true" className="text-stone-400" />
      )}
      <output className="sr-only">{estaCopiado ? "Correo copiado al portapapeles" : ""}</output>
    </button>
  );
}
