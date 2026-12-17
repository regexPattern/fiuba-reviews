import { describe, expect, it } from "vitest";
import { DOCENTE_NUEVO } from "./puntuacion";
import { filtrarReasignaciones } from "./reasignacion";

describe("filtrarReasignaciones", () => {
  it("descarta las reasignaciones confirmadas para otra elección", () => {
    const elegidos = { TA001: { "PEREZ JUAN": "d1", "GOMEZ ANA": "d3" } };
    const reasignaciones = {
      TA001: { "PEREZ JUAN": "d1", "GOMEZ ANA": "d2" },
      TA002: { "LOPEZ LUIS": DOCENTE_NUEVO }
    };
    expect(filtrarReasignaciones(elegidos, reasignaciones)).toEqual({
      TA001: { "PEREZ JUAN": "d1" }
    });
  });
});
