import { afterEach, describe, expect, it, vi } from "vitest";
import { env } from "@/env";
import { revalidarOfertasSitio } from "./revalidacion";

vi.mock("@/env", () => ({ env: { LOG_LEVEL: "error" } }));

const CONFIGURACION = { SITIO_WEB_URL: "https://sitio.test", REVALIDATE_SECRET: "secreto" };

function simularSitio(respuesta: () => Promise<Response>) {
  const pedir = vi.fn<typeof fetch>(respuesta);
  vi.stubGlobal("fetch", pedir);
  return pedir;
}

afterEach(() => {
  vi.unstubAllGlobals();
  Object.assign(env, { SITIO_WEB_URL: undefined, REVALIDATE_SECRET: undefined });
});

describe("revalidarOfertasSitio", () => {
  it("no llama al sitio si falta la configuración", async () => {
    const pedir = simularSitio(async () => new Response());

    expect(await revalidarOfertasSitio()).toBe("sin-configurar");
    expect(pedir).not.toHaveBeenCalled();
  });

  it("pide revalidar solo las ofertas", async () => {
    Object.assign(env, CONFIGURACION);
    const pedir = simularSitio(async () => new Response());

    expect(await revalidarOfertasSitio()).toBe("revalidado");
    const [url, opciones] = pedir.mock.calls[0]!;
    expect(String(url)).toBe("https://sitio.test/api/revalidate");
    expect(opciones).toMatchObject({
      method: "POST",
      headers: { Authorization: "Bearer secreto" },
      body: '{"ofertas":true}'
    });
  });

  it("informa el fallo sin lanzarlo", async () => {
    Object.assign(env, CONFIGURACION);

    simularSitio(async () => new Response(null, { status: 401 }));
    expect(await revalidarOfertasSitio()).toBe("fallo");
    simularSitio(async () => Promise.reject(new DOMException("tardó", "TimeoutError")));
    expect(await revalidarOfertasSitio()).toBe("fallo");
  });
});
