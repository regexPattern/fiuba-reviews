"use client";

import type { MateriaVigente } from "@/server/db/queries/materias";
import {
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState
} from "react";

const MateriasContext = createContext<{
  materias: Map<string, MateriaVigente>;
  registrar: (materias: MateriaVigente[]) => void;
}>({ materias: new Map(), registrar: () => {} });

/*
 * La lista llega con el header, que está en el App Shell de todas las rutas, así que ya está en el
 * navegador al navegar a una materia. La usan los skeletons de la materia, que también son parte
 * del App Shell y no pueden traer datos de la materia de la URL.
 */
export function MateriasVigentesProvider({ children }: { children: ReactNode }) {
  const [lista, setLista] = useState<MateriaVigente[]>([]);
  const materias = useMemo(() => new Map(lista.map((m) => [m.codigo, m])), [lista]);
  const registrar = useCallback((materias: MateriaVigente[]) => setLista(materias), []);

  return <MateriasContext value={{ materias, registrar }}>{children}</MateriasContext>;
}

export function RegistrarMateriasVigentes({ materias }: { materias: MateriaVigente[] }) {
  const { registrar } = useContext(MateriasContext);

  useEffect(() => registrar(materias), [registrar, materias]);

  return null;
}

/** Devuelve la materia vigente con ese código, si ya se cargó la lista. */
export function useMateriaVigente(codigo: string) {
  return useContext(MateriasContext).materias.get(codigo);
}
