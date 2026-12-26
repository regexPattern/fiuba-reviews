import type { VersionComision } from "@/model/ofertas";
import type { AvisoRevisionDe } from "@/model/preparacion/avisos";
import { normalizarNombre } from "@/model/nombres";
import { mapearRol, prioridadRol, type Rol } from "@/model/roles";

type RolPublicado = { nombreSiu: string; carrera: string; publicado: string; rol: Rol | null };

export function avisarRolesDistintos(
  comisiones: { nombre: string; versiones: VersionComision[] }[]
): AvisoRevisionDe<"roles-distintos">[] {
  return comisiones.flatMap(({ nombre, versiones }) =>
    agruparPorDocente(rolesPublicados(versiones)).flatMap((publicados) => {
      const roles = [...Map.groupBy(publicados, (p) => p.rol)]
        .flatMap(([rol, grupo]) =>
          rol ? [{ rol, carreras: [...new Set(grupo.map((p) => p.carrera))] }] : []
        )
        .toSorted((a, b) => prioridadRol(a.rol) - prioridadRol(b.rol));
      return roles.length > 1
        ? [
            {
              tipo: "roles-distintos" as const,
              nombreSiu: publicados[0]!.nombreSiu,
              comision: nombre,
              roles
            }
          ]
        : [];
    })
  );
}

export function avisarRolesDesconocidos(
  versiones: VersionComision[]
): AvisoRevisionDe<"rol-desconocido">[] {
  return agruparPorDocente(rolesPublicados(versiones))
    .filter((publicados) => publicados.every((p) => !p.rol))
    .map((publicados) => ({
      tipo: "rol-desconocido",
      nombreSiu: publicados[0]!.nombreSiu,
      roles: [...new Set(publicados.map((p) => p.publicado))]
    }));
}

function rolesPublicados(versiones: VersionComision[]): RolPublicado[] {
  return versiones.flatMap(({ carrera, docentes }) =>
    docentes.flatMap(({ nombre: nombreSiu, rol: publicado }) =>
      publicado?.trim() ? [{ nombreSiu, carrera, publicado, rol: mapearRol(publicado) }] : []
    )
  );
}

function agruparPorDocente(roles: RolPublicado[]) {
  return [...Map.groupBy(roles, (r) => normalizarNombre(r.nombreSiu)).values()];
}
