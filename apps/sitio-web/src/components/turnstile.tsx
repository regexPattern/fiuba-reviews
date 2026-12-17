"use client";

import { type TurnstileInstance, Turnstile as Widget } from "@marsidev/react-turnstile";
import { type Ref, useImperativeHandle, useRef, useState } from "react";
import { env } from "@/env";
import { MENSAJE_ERROR_TURNSTILE } from "@/lib/turnstile";

export type TurnstileHandle = {
  /** Devuelve el token actual o espera al próximo, si todavía se está generando. */
  obtenerToken(): Promise<string>;
  /** Descarta el token actual y genera otro. Hay que llamarlo después de cada envío. */
  reset(): void;
};

type Espera = { resolve(token: string): void; reject(error: Error): void };

/**
 * Widget de Turnstile que solo se muestra si Cloudflare necesita que el usuario interactúe. El
 * token se genera apenas se monta, así en general ya está listo al enviar.
 *
 * La espera del token se resuelve acá porque `getResponsePromise` de la librería rechaza si el
 * token todavía no está, por ejemplo mientras el usuario resuelve el challenge.
 */
export function Turnstile({
  ref,
  accion,
  className
}: {
  ref: Ref<TurnstileHandle>;
  /** Se ve en las analíticas de Turnstile para distinguir los formularios. */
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
      /* Si falta resolver el challenge, se lo muestra por si quedó fuera de la pantalla. */
      if (visible) {
        contenedorRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
      return new Promise((resolve, reject) => esperasRef.current.push({ resolve, reject }));
    },
    reset() {
      tokenRef.current = null;
      /*
       * Se oculta recién acá y no al resolver el challenge, porque Turnstile sigue mostrando el
       * mensaje de éxito hasta el reset.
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
   * Mientras es invisible no se oculta con `display: none`, porque el iframe del widget tiene que
   * seguir corriendo, y se saca del flujo para que no sume espacios del layout.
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
