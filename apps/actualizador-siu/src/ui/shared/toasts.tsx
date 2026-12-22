"use client";

import { Toast } from "@base-ui/react/toast";
import { AlertCircle, Close } from "@withicons/react/line";

const manager = Toast.createToastManager();

export function mostrarError(mensaje: string) {
  manager.add({ id: mensaje, title: mensaje, priority: "high" });
}

export function Toasts() {
  return (
    <Toast.Provider toastManager={manager} timeout={8000}>
      <Toast.Portal>
        <Errores />
      </Toast.Portal>
    </Toast.Provider>
  );
}

function Errores() {
  const { toasts } = Toast.useToastManager();

  return (
    <Toast.Viewport
      aria-label="Notificaciones"
      className="fixed right-4 bottom-5 z-60 flex w-[min(24rem,calc(100%-2rem))] flex-col-reverse gap-3 sm:right-6 sm:bottom-6"
    >
      {toasts.map((toast) => (
        <Toast.Root
          key={toast.id}
          toast={toast}
          className="flex items-start gap-2.5 relieve bg-red-700 p-3 text-sm font-medium text-white transition-[translate,opacity] duration-150 ease-out [--relieve:var(--color-red-900)] data-ending-style:translate-y-2 data-ending-style:opacity-0 data-limited:hidden data-starting-style:translate-y-2 data-starting-style:opacity-0 motion-reduce:transition-none"
        >
          <AlertCircle size={18} aria-hidden="true" className="mt-px shrink-0" />
          <Toast.Title className="min-w-0 flex-1 wrap-anywhere" />
          <Toast.Close
            aria-label="Cerrar aviso"
            className="-m-1 flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-sm hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white"
          >
            <Close size={16} aria-hidden="true" />
          </Toast.Close>
        </Toast.Root>
      ))}
    </Toast.Viewport>
  );
}
