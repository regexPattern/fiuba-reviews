import { describe, expect, it } from "vitest";
import {
  MAX_LARGO_COMENTARIO,
  MAX_VOLUMEN_PENDIENTE,
  MIN_VOLUMEN_RESUMEN,
  calcularVolumen,
  debeResumirse
} from "./resumen-comentarios";

describe("calcularVolumen", () => {
  it("devuelve 0 sin comentarios", () => {
    expect(calcularVolumen([])).toBe(0);
  });

  it("suma los largos de los comentarios", () => {
    expect(calcularVolumen([100, 200, 50])).toBe(350);
  });

  it("topea el aporte de cada comentario", () => {
    expect(calcularVolumen([5000, 100])).toBe(MAX_LARGO_COMENTARIO + 100);
  });
});

describe("debeResumirse", () => {
  describe("sin resumen previo", () => {
    const resumir = (largos: number[]) =>
      debeResumirse({ volumen: calcularVolumen(largos), volumenUltimoResumen: null });

    it("no resume por debajo del mínimo", () => {
      expect(debeResumirse({ volumen: MIN_VOLUMEN_RESUMEN - 1, volumenUltimoResumen: null })).toBe(
        false
      );
    });

    it("resume al llegar al mínimo", () => {
      expect(debeResumirse({ volumen: MIN_VOLUMEN_RESUMEN, volumenUltimoResumen: null })).toBe(
        true
      );
    });

    it("no resume un único comentario, por largo que sea", () => {
      expect(resumir([20_000])).toBe(false);
    });

    it("resume dos comentarios largos", () => {
      expect(resumir([600, 700])).toBe(true);
    });

    it("no resume muchos comentarios cortos", () => {
      expect(resumir([130, 130, 130, 130])).toBe(false);
    });
  });

  describe("con resumen previo", () => {
    it("no regenera sin texto nuevo", () => {
      expect(debeResumirse({ volumen: 1000, volumenUltimoResumen: 1000 })).toBe(false);
    });

    it("regenera cuando el texto nuevo llega a la mitad del ya resumido", () => {
      expect(debeResumirse({ volumen: 1499, volumenUltimoResumen: 1000 })).toBe(false);
      expect(debeResumirse({ volumen: 1500, volumenUltimoResumen: 1000 })).toBe(true);
    });

    it("con mucho texto resumido, regenera al llegar al máximo pendiente", () => {
      const volumenUltimoResumen = 20_000;

      expect(
        debeResumirse({
          volumen: volumenUltimoResumen + MAX_VOLUMEN_PENDIENTE - 1,
          volumenUltimoResumen
        })
      ).toBe(false);
      expect(
        debeResumirse({
          volumen: volumenUltimoResumen + MAX_VOLUMEN_PENDIENTE,
          volumenUltimoResumen
        })
      ).toBe(true);
    });

    it("no regenera si se borraron comentarios", () => {
      expect(debeResumirse({ volumen: 800, volumenUltimoResumen: 1200 })).toBe(false);
    });
  });
});
