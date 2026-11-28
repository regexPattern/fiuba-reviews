import { Loader } from "@withicons/loaders/react";

export function IconoCargando({ size = 16, className }: { size?: number; className?: string }) {
  return <Loader name="infinity" size={size} label="" className={`shrink-0 ${className ?? ""}`} />;
}
