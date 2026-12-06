import type { Metadata } from "next";
import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Actualizador SIU | FIUBA Reviews",
  robots: { index: false, follow: false }
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es-AR">
      {/* El body es el que scrollea para que el contenido pase por debajo del encabezado. En el
          paso 2 no llega a scrollear porque cada columna tiene su propio scroll. */}
      <body className="flex h-dvh scrollbar-gutter-stable flex-col overflow-y-auto bg-white font-sans antialiased">
        <header className="sticky top-0 z-20 shrink-0 bg-white/75 backdrop-blur-xl">
          <nav className="mx-auto flex h-14 max-w-6xl items-center gap-2.5 px-6">
            <Link
              href="/"
              className="flex items-center gap-2.5 text-base font-medium tracking-tight text-stone-900"
            >
              <span
                aria-hidden="true"
                className="flex size-7 items-center justify-center relieve bg-fiuba text-sm font-semibold tracking-tighter text-white [--relieve-alto:2px] [--relieve:var(--color-fiuba-oscuro)]"
              >
                AS
              </span>
              Actualizador SIU
            </Link>
          </nav>
        </header>
        {children}
      </body>
    </html>
  );
}
