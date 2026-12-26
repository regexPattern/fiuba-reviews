import { describe, expect, it } from "vitest";
import { clase } from "./constructores-prueba";
import {
  describirHorarios,
  describirSuperposiciones,
  seSuperponen,
  sonHorariosIncompatibles,
  tienenMismoHorario
} from "./horarios";

describe("seSuperponen", () => {
  it("exige el mismo día y una franja en común", () => {
    const martes = [clase("Martes", "14:00", "17:00")];
    expect(seSuperponen(martes, [clase("Martes", "16:00", "18:00")])).toBe(true);
    expect(seSuperponen(martes, [clase("Martes", "17:00", "19:00")])).toBe(false);
    expect(seSuperponen(martes, [clase("Jueves", "14:00", "17:00")])).toBe(false);
  });
});

describe("sonHorariosIncompatibles", () => {
  it("no considera incompatible un horario sin definir", () => {
    expect(sonHorariosIncompatibles([clase("Martes")], [])).toBe(false);
    expect(sonHorariosIncompatibles([clase("Martes")], [clase("Jueves")])).toBe(true);
  });
});

describe("tienenMismoHorario", () => {
  it("no distingue cómo se reparten la teórica y la práctica", () => {
    expect(
      tienenMismoHorario(
        [clase("Sábado", "11:00", "13:00"), clase("Sábado", "09:00", "11:00")],
        [clase("Sábado", "09:00", "13:00")]
      )
    ).toBe(true);
  });

  it("no compara horarios sin definir ni coincidencias parciales", () => {
    expect(tienenMismoHorario([], [])).toBe(false);
    expect(tienenMismoHorario([clase("Lunes")], [clase("Lunes"), clase("Martes")])).toBe(false);
  });
});

describe("describirHorarios", () => {
  it("ordena las franjas por día y junta las seguidas", () => {
    expect(
      describirHorarios([
        clase("Jueves", "14:00", "17:00"),
        clase("Martes", "11:00", "13:00"),
        clase("Martes", "09:00", "11:00"),
        clase("Martes", "18:00", "20:00")
      ])
    ).toEqual(["Martes de 09:00 a 13:00", "Martes de 18:00 a 20:00", "Jueves de 14:00 a 17:00"]);
  });
});

describe("describirSuperposiciones", () => {
  it("devuelve solo las franjas en común", () => {
    expect(
      describirSuperposiciones(
        [clase("Martes", "14:00", "17:00"), clase("Jueves", "14:00", "17:00")],
        [clase("Martes", "15:00", "19:00"), clase("Jueves", "17:00", "19:00")]
      )
    ).toEqual(["Martes de 15:00 a 17:00"]);
  });
});
