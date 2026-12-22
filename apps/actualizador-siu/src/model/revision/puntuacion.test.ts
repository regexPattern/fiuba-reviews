import type { Candidato, DocenteEmparejado } from "@/model/docentes";
import { describe, expect, it, vi } from "vitest";
import {
  armarPedido,
  clavePar,
  puntuarPares,
  type Asistente,
  type PedidoPuntuacion
} from "./puntuacion";

function candidato(codigo: string, codigoMateria = "CB001"): Candidato {
  return {
    codigo,
    nombre: codigo,
    nombreSiu: null,
    codigoMateria,
    puntaje: 1,
    desglose: { trigramas: 1, cobertura: 0, bonoColegas: 0, bonoMenciones: 0 }
  };
}

function nuevo(
  nombreSiu: string,
  candidatos: Candidato[],
  rolesSiu: string[] = []
): DocenteEmparejado {
  return {
    nombreSiu,
    rol: null,
    rolesSiu,
    estado: "nuevo",
    motivo: "sin-vinculo",
    candidatos
  };
}

describe("armarPedido", () => {
  it("arma el pedido con los pares de docentes nuevos y la lista única de docentes del SIU", () => {
    const pedido = armarPedido({
      codigo: "CB001",
      nombre: "Análisis I",
      catedras: [
        {
          docentes: [
            { nombre: "RUIZ MARIA", rol: "Titular" },
            { nombre: "PEREZ JUAN", rol: "Ayudante" }
          ],
          comisiones: ["Curso 1"],
          carreras: ["Informática"]
        },
        {
          docentes: [{ nombre: "RUIZ MARIA", rol: "Titular" }],
          comisiones: ["Curso 2"],
          carreras: ["Informática"]
        }
      ],
      docentes: [
        {
          nombreSiu: "PEREZ JUAN",
          rol: "ayudante",
          rolesSiu: ["Ayudante"],
          estado: "registrado",
          docente: {
            codigo: "d0",
            nombre: "Pérez",
            nombreSiu: "PEREZ JUAN",
            codigoMateria: "CB001"
          }
        },
        nuevo("RUIZ MARIA", [candidato("d1")], ["Profesor Titular"]),
        nuevo("GOMEZ ANA", [])
      ]
    });

    expect(pedido).toEqual({
      materia: { codigo: "CB001", nombre: "Análisis I" },
      docentesSiu: ["RUIZ MARIA", "PEREZ JUAN"],
      pares: [
        {
          nombreSiu: "RUIZ MARIA",
          rolesSiu: ["Profesor Titular"],
          candidato: {
            codigo: "d1",
            nombre: "d1",
            nombreSiu: null,
            codigoMateria: "CB001",
            colegas: [],
            menciones: []
          }
        }
      ]
    });
  });

  it("devuelve null cuando ningún docente nuevo tiene candidatos", () => {
    expect(
      armarPedido({
        codigo: "CB001",
        nombre: "Análisis I",
        catedras: [],
        docentes: [nuevo("GOMEZ ANA", [])]
      })
    ).toBeNull();
  });
});

describe("puntuarPares", () => {
  it("asocia cada par con su probabilidad, completa faltantes con null y propaga errores", async () => {
    const pedido: PedidoPuntuacion = {
      materia: { codigo: "CB001", nombre: "Materia" },
      docentesSiu: ["RUIZ MARIA"],
      pares: [
        {
          nombreSiu: "RUIZ MARIA",
          rolesSiu: [],
          candidato: { ...candidato("d0"), nombreSiu: null, colegas: [], menciones: [] }
        },
        {
          nombreSiu: "RUIZ MARIA",
          rolesSiu: [],
          candidato: { ...candidato("d1"), nombreSiu: null, colegas: [], menciones: [] }
        },
        {
          nombreSiu: "RUIZ MARIA",
          rolesSiu: [],
          candidato: { ...candidato("d2"), nombreSiu: null, colegas: [], menciones: [] }
        }
      ]
    };
    const asistente = vi.fn<Asistente>(async () => [null, 0.5]);

    const probabilidades = await puntuarPares(pedido, asistente);

    expect(asistente).toHaveBeenCalledWith(pedido);
    expect(probabilidades).toEqual({
      [clavePar("RUIZ MARIA", "d0")]: null,
      [clavePar("RUIZ MARIA", "d1")]: 0.5,
      [clavePar("RUIZ MARIA", "d2")]: null
    });
    asistente.mockRejectedValueOnce(new Error("Sin respuesta"));
    await expect(puntuarPares(pedido, asistente)).rejects.toThrow("Sin respuesta");
  });
});
