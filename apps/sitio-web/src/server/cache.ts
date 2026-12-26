export const tags = {
  materias: "materias",
  materia: (codigo: string) => `materia:${codigo}`,
  catedras: (codigoMateria: string) => `catedras:${codigoMateria}`,
  catedra: (codigo: string) => `catedra:${codigo}`,
  ofertas: "ofertas",
  // La carga de cuatrimestres en la base es manual y requiere invalidar este tag.
  cuatrimestres: "cuatrimestres"
} as const;
