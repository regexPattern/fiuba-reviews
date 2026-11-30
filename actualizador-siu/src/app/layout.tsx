import type { Metadata } from "next";
import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Actualizador SIU", template: "%s | Actualizador SIU" },
  robots: { index: false, follow: false }
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es-AR">
      <body className="flex min-h-dvh flex-col bg-white font-sans antialiased">
        <header className="sticky top-0 z-40 border-b border-stone-300 bg-white/75 backdrop-blur-xl">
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
            <span className="rounded-full border-[1.5px] border-red-700 bg-red-500 px-1.5 text-xs font-semibold text-white">
              dev
            </span>
          </nav>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-8">{children}</main>
      </body>
    </html>
  );
}
