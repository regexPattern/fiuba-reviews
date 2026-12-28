"use client";

import { type TurnstileInstance, Turnstile as Widget } from "@marsidev/react-turnstile";
import { type Ref, useImperativeHandle, useRef, useState } from "react";
import { env } from "@/env";
import { MENSAJE_ERROR_TURNSTILE } from "@/lib/turnstile";

export type TurnstileHandle = {
  obtenerToken(): Promise<string>;
  reset(): void;
};

type Espera = { resolve(token: string): void; reject(error: Error): void };

/**
 * Si el usuario todavía está resolviendo la verificación, no hay token y
 * `getResponsePromise` rechaza la promesa.
 */
export function Turnstile({
  ref,
  accion,
  className
}: {
  ref: Ref<TurnstileHandle>;
  accion: string;
  className?: string;
}) {
  const contenedorRef = useRef<HTMLDivElement>(null);
  const widgetRef = useRef<TurnstileInstance>(null);
  const tokenRef = useRef<string | null>(null);
  const falloRef = useRef(false);
  const esperasRef = useRef<Espera[]>([]);
  const [visible, setVisible] = useState(false);

  useImperativeHandle(ref, () => ({
    obtenerToken() {
      if (tokenRef.current) {
        return Promise.resolve(tokenRef.current);
      }
      if (falloRef.current) {
        return Promise.reject(new Error(MENSAJE_ERROR_TURNSTILE));
      }
      if (visible) {
        contenedorRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
      return new Promise((resolve, reject) => esperasRef.current.push({ resolve, reject }));
    },
    reset() {
      tokenRef.current = null;
      /*
       * Turnstile muestra el mensaje de éxito hasta que se llama a `reset`.
       */
      setVisible(false);
      widgetRef.current?.reset();
    }
  }));

  function resolver(token: string) {
    tokenRef.current = token;
    falloRef.current = false;
    for (const { resolve } of esperasRef.current.splice(0)) {
      resolve(token);
    }
  }

  function rechazar() {
    tokenRef.current = null;
    falloRef.current = true;
    for (const { reject } of esperasRef.current.splice(0)) {
      reject(new Error(MENSAJE_ERROR_TURNSTILE));
    }
  }

  /*
   * El iframe de Turnstile necesita seguir activo aunque el widget sea invisible.
   * Con `display: none` deja de funcionar.
   */
  return (
    <div ref={contenedorRef} className={visible ? className : "absolute"}>
      <Widget
        ref={widgetRef}
        className="w-full max-w-sm"
        siteKey={env.NEXT_PUBLIC_TURNSTILE_SITE_KEY}
        options={{
          action: accion,
          appearance: "interaction-only",
          theme: "light",
          size: "flexible",
          language: "es",
          responseField: false,
          refreshExpired: "auto"
        }}
        onSuccess={resolver}
        onExpire={() => (tokenRef.current = null)}
        onError={rechazar}
        onUnsupported={rechazar}
        scriptOptions={{ onError: rechazar }}
        onBeforeInteractive={() => setVisible(true)}
      />
    </div>
  );
}
