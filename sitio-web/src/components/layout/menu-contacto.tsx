"use client";

import { Menu } from "@base-ui/react/menu";
import { IconBrandGithub, IconBrandLinkedin } from "@tabler/icons-react";
import { ArrowUpRight, ChevronDown, Mail } from "@withicons/react/line";
import type { ReactNode } from "react";
import { env } from "@/env";

const CONTACTOS: { label: string; href: string; icono: ReactNode; esExterno: boolean }[] = [
  {
    label: "LinkedIn",
    href: `https://www.linkedin.com/in/${env.NEXT_PUBLIC_CONTACTO_LINKEDIN}`,
    icono: <IconBrandLinkedin size={18} aria-hidden="true" className="text-[#0a66c2]" />,
    esExterno: true
  },
  {
    label: "GitHub",
    href: `https://github.com/${env.NEXT_PUBLIC_CONTACTO_GITHUB}`,
    icono: <IconBrandGithub size={18} aria-hidden="true" className="text-[#181717]" />,
    esExterno: true
  },
  {
    label: "Correo",
    href: `mailto:${env.NEXT_PUBLIC_CONTACTO_CORREO}`,
    icono: <Mail size={18} aria-hidden="true" className="text-stone-500" />,
    esExterno: false
  }
];

export function MenuContacto() {
  return (
    <Menu.Root>
      <Menu.Trigger
        aria-label="Contacto"
        className="group boton-terciario h-9 data-popup-open:bg-stone-100"
      >
        <Mail size={18} aria-hidden="true" className="text-stone-500 sm:hidden" />
        <span className="hidden sm:inline">Contacto</span>
        <ChevronDown
          size={14}
          aria-hidden="true"
          className="hidden text-stone-400 transition-transform duration-150 group-data-popup-open:rotate-180 motion-reduce:transition-none sm:block"
        />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner side="bottom" align="end" sideOffset={6} className="z-50">
          <Menu.Popup className="w-48 origin-(--transform-origin) relieve bg-white p-1 text-sm transition-[transform,opacity] duration-150 outline-none data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0 motion-reduce:transition-none">
            {CONTACTOS.map(({ label, href, icono, esExterno }) => (
              <Menu.LinkItem
                key={label}
                href={href}
                closeOnClick
                {...(esExterno && { target: "_blank", rel: "noopener noreferrer" })}
                className="flex items-center gap-2 rounded-md px-2.5 py-2 text-stone-700 outline-none data-highlighted:bg-stone-100 data-highlighted:text-stone-900"
              >
                {icono}
                {label}
                {esExterno && (
                  <ArrowUpRight size={14} aria-hidden="true" className="ml-auto text-stone-400" />
                )}
              </Menu.LinkItem>
            ))}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
