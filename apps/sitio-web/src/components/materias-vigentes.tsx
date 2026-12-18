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

export function useMateriaVigente(codigo: string) {
  return useContext(MateriasContext).materias.get(codigo);
}
