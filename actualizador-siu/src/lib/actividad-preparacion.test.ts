import type { InformarPaso, PasoPreparacion, ResumenPreparacion } from "./preparacion";
import { expect, it, vi } from "vitest";
import { compartirPreparacion } from "./actividad-preparacion";

const resumen: ResumenPreparacion = {
  revision: "revision",
  codigos: { aplicados: [], fallidos: [], pendientes: [], ambiguos: [], sinRegistrar: [] }
};

it("conserva una fila por etapa y comparte el historial completo con quien llega durante el parseo", async () => {
  const fin = Promise.withResolvers<void>();
  const lectura: PasoPreparacion = {
    etapa: "lectura",
    estado: "completo",
    mensaje: "Se leyeron 8 ofertas"
  };
  const parseo: PasoPreparacion = { etapa: "parseo", estado: "en-curso", mensaje: "Parseando…" };
  const parseadas: PasoPreparacion = {
    ...parseo,
    estado: "completo",
    mensaje: "8 ofertas parseadas"
  };
  const ejecutar = vi.fn(async (informar: InformarPaso) => {
    informar({ ...lectura, estado: "en-curso" });
    informar(lectura);
    informar(parseo);
    await fin.promise;
    informar(parseadas);
    return resumen;
  });
  const preparar = compartirPreparacion(ejecutar);
  const primero = vi.fn();
  const segundo = vi.fn();
  const a = preparar(primero);
  const b = preparar(segundo);
  expect(segundo).toHaveBeenCalledWith([lectura, parseo]);
  fin.resolve();
  expect(await Promise.all([a, b])).toEqual([resumen, resumen]);
  expect(primero).toHaveBeenLastCalledWith([lectura, parseadas]);
  expect(segundo).toHaveBeenLastCalledWith([lectura, parseadas]);
  expect(ejecutar).toHaveBeenCalledTimes(1);
});

it("no arrastra los pasos interrumpidos al reintentar", async () => {
  let intentos = 0;
  const preparar = compartirPreparacion(async (informar) => {
    if (++intentos === 1) {
      informar({ etapa: "lectura", estado: "en-curso", mensaje: "Leyendo…" });
      throw new Error("Falló la lectura");
    }
    return resumen;
  });
  await expect(preparar(vi.fn())).rejects.toThrow("Falló la lectura");
  const oyente = vi.fn();
  await preparar(oyente);
  expect(oyente).toHaveBeenCalledWith([]);
});
