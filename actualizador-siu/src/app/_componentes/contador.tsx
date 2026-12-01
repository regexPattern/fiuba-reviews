export function Contador({ cantidad }: { cantidad: number }) {
  return (
    <span className="flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full border-[1.5px] border-stone-300 px-1.5 font-mono text-xs font-normal tracking-normal text-stone-600 tabular-nums">
      {cantidad}
    </span>
  );
}
