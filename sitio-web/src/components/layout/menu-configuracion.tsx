"use client";

import type { ReactNode } from "react";
import { Menu } from "@base-ui/react/menu";
import { Check, Monitor, Moon, Palette, Sun } from "@withicons/react/line";
import { useTema } from "@/hooks/use-tema";
import { esTema, type Tema } from "@/lib/tema";
import { CLASES_ITEM, MenuHeader } from "./menu-header";

const OPCIONES_TEMA: { tema: Tema; label: string; icono: ReactNode }[] = [
  {
    tema: "sistema",
    label: "Sistema",
    icono: <Monitor size={18} aria-hidden="true" className="text-stone-500" />
  },
  {
    tema: "claro",
    label: "Claro",
    icono: <Sun size={18} aria-hidden="true" className="text-amber-500" />
  },
  {
    tema: "oscuro",
    label: "Oscuro",
    icono: <Moon size={18} aria-hidden="true" className="text-indigo-500" />
  }
];

export function MenuConfiguracion() {
  const [tema, setTema] = useTema();

  return (
    <MenuHeader
      label="Configuración"
      esSoloIcono
      icono={<Palette size={18} aria-hidden="true" className="text-stone-500" />}
    >
      <Menu.Group>
        <Menu.GroupLabel className="px-2.5 pt-1.5 pb-1 rotulo text-stone-500">Tema</Menu.GroupLabel>
        <Menu.RadioGroup
          value={tema}
          onValueChange={(valor) => {
            if (esTema(valor)) setTema(valor);
          }}
        >
          {OPCIONES_TEMA.map(({ tema, label, icono }) => (
            <Menu.RadioItem key={tema} value={tema} className={CLASES_ITEM}>
              {icono}
              {label}
              <Menu.RadioItemIndicator className="ml-auto text-stone-500">
                <Check size={14} aria-hidden="true" />
              </Menu.RadioItemIndicator>
            </Menu.RadioItem>
          ))}
        </Menu.RadioGroup>
      </Menu.Group>
    </MenuHeader>
  );
}
