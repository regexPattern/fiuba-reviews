"use client";

import type { ReactNode } from "react";
import { Menu } from "@base-ui/react/menu";
import { ArrowUpRight, ChevronDown } from "@withicons/react/line";

export const CLASES_ITEM =
  "flex items-center gap-2 rounded-md px-2.5 py-2 text-stone-700 outline-none data-highlighted:bg-stone-100 data-highlighted:text-stone-900";

export function MenuHeader({
  label,
  icono,
  esSoloIcono = false,
  children
}: {
  label: string;
  icono: ReactNode;
  esSoloIcono?: boolean;
  children: ReactNode;
}) {
  return (
    <Menu.Root>
      <Menu.Trigger
        aria-label={label}
        className="group wm-trigger boton-terciario h-9 data-popup-open:bg-stone-100"
      >
        {icono}
        {!esSoloIcono && (
          <ChevronDown
            size={14}
            aria-hidden="true"
            className="hidden text-stone-400 transition-transform duration-150 group-data-popup-open:rotate-180 motion-reduce:transition-none sm:block"
          />
        )}
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner side="bottom" align="end" sideOffset={6} className="z-50">
          <Menu.Popup className="w-56 origin-(--transform-origin) relieve bg-white p-1 text-sm transition-[transform,opacity] duration-150 outline-none data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0 motion-reduce:transition-none">
            {children}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}

export function GrupoMenuHeader({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Menu.Group className="not-first:mt-1 not-first:border-t not-first:border-stone-200 not-first:pt-1">
      <Menu.GroupLabel className="px-2.5 pt-1.5 pb-1 rotulo text-stone-500">
        {label}
      </Menu.GroupLabel>
      {children}
    </Menu.Group>
  );
}

export function ItemMenuHeader({
  label,
  icono,
  esExterno = false,
  ...props
}: Omit<Menu.LinkItem.Props, "children" | "className"> & {
  label: string;
  icono: ReactNode;
  esExterno?: boolean;
}) {
  return (
    <Menu.LinkItem
      closeOnClick
      {...(esExterno && { target: "_blank", rel: "noopener noreferrer" })}
      {...props}
      className={CLASES_ITEM}
    >
      {icono}
      {label}
      {esExterno && (
        <ArrowUpRight size={14} aria-hidden="true" className="ml-auto text-stone-400" />
      )}
    </Menu.LinkItem>
  );
}
