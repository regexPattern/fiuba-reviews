import type { VersionComision } from "@/model/ofertas";
import type { AvisoRevisionDe } from "@/model/preparacion/avisos";
import { normalizarNombre } from "@/model/nombres";
import { claveComision, esInternacional, firmarDocentes } from "@/model/preparacion/comisiones";
import { tienenMismoHorario } from "@/model/preparacion/horarios";
import {
  citar,
  clasesDe,
  compartenDocentes,
  docentesDe,
  type ComisionPublicada
} from "./publicadas";

type AvisoInternacional = AvisoRevisionDe<
  "posible-cupo-internacional" | "posible-inscripcion-comun"
>;

/**
 * Una inscripción para estudiantes internacionales puede ser otro cupo de una cursada ordinaria.
 * El SIU no lo aclara, así que solo se señalan los indicios.
 */
export function avisarInternacionales(publicadas: ComisionPublicada[]): AvisoInternacional[] {
  const [internacionales, ordinarias] = separarInternacionales(publicadas);
  return [
    ...internacionales.flatMap((variante) => compararVariante(variante, ordinarias)),
    ...ordinarias.flatMap((comision) => {
      const [variantes, hermanas] = separarInternacionales(subcomisionesDe(comision));
      const otras = [...hermanas, ...ordinarias.filter((o) => o !== comision)];
      return variantes.flatMap((variante) => compararVariante(variante, otras));
    })
  ];
}

function separarInternacionales(publicadas: ComisionPublicada[]) {
  return [
    publicadas.filter((p) => esInternacional(p.nombre)),
    publicadas.filter((p) => !esInternacional(p.nombre))
  ] as const;
}

function subcomisionesDe({ versiones }: ComisionPublicada): ComisionPublicada[] {
  const subcomisiones = versiones.flatMap((v) =>
    v.subcomisiones.map((s): VersionComision => ({
      ...s,
      carrera: v.carrera,
      clasesPropias: s.clases,
      subcomisiones: [],
      porDesignar: []
    }))
  );
  return [...Map.groupBy(subcomisiones, (s) => claveComision(s.nombre))].map(([clave, grupo]) => ({
    clave,
    nombre: grupo[0]!.nombre,
    versiones: grupo
  }));
}

function compararVariante(
  variante: ComisionPublicada,
  ordinarias: ComisionPublicada[]
): AvisoInternacional[] {
  const docentes = docentesDe(variante);
  const equipo = firmarDocentes(docentes);
  const relacionadas = ordinarias.filter((o) => compartenDocentes(docentes, docentesDe(o)));
  if (relacionadas.some((o) => firmarDocentes(docentesDe(o)) === equipo)) {
    return [];
  }
  const seDictanJuntas = relacionadas.filter((o) =>
    variante.versiones.some((v) =>
      o.versiones.some((otra) => tienenMismoHorario(v.clases, otra.clases))
    )
  );
  if (seDictanJuntas.length > 0) {
    return [
      {
        tipo: "posible-cupo-internacional",
        variante: citar(variante),
        otras: seDictanJuntas.map(citar)
      }
    ];
  }
  return clasesDe(variante).length === 0 && reuneVariosEquipos(variante, relacionadas)
    ? [
        {
          tipo: "posible-inscripcion-comun",
          variante: citar(variante),
          otras: relacionadas.map(citar)
        }
      ]
    : [];
}

function reuneVariosEquipos(variante: ComisionPublicada, relacionadas: ComisionPublicada[]) {
  const propios = new Set(docentesDe(variante).map((d) => normalizarNombre(d.nombre)));
  const aportes = relacionadas.map((o) =>
    docentesDe(o).filter((d) => propios.has(normalizarNombre(d.nombre)))
  );
  const reunidos = firmarDocentes(aportes.flat());
  return aportes.length > 0 && aportes.every((aporte) => firmarDocentes(aporte) !== reunidos);
}
