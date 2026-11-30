import type { Metadata, Viewport } from "next";
import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import { Footer } from "@/components/layout/footer";
import { Header } from "@/components/layout/header";
import { Noticia } from "@/components/layout/noticia";
import { MateriasVigentesProvider } from "@/components/materias-vigentes";
import { env } from "@/env";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(env.NEXT_PUBLIC_BASE_URL),
  title: { default: "FIUBA Reviews", template: "%s | FIUBA Reviews" },
  authors: [{ name: "Carlos Eduardo Castillo Pereira" }],
  robots: { index: true, follow: true, "max-snippet": -1, "max-image-preview": "large" }
};

/*
 * `viewportFit: "cover"` hace que la página ocupe toda la pantalla, incluso debajo del notch y
 * de la barra flotante de Safari (iOS 26+). Por eso cada elemento pegado a un borde (header,
 * drawers, footers) suma `env(safe-area-inset-*)` a su padding para no quedar tapado.
 */
export const viewport: Viewport = { viewportFit: "cover" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // `suppressHydrationWarning`: el script de `Noticia` modifica `<html>` antes de hidratar.
    <html lang="es-AR" suppressHydrationWarning>
      <body className="relative flex min-h-dvh flex-col bg-white font-sans antialiased">
        <MateriasVigentesProvider>
          <Header />
          <div className="flex-1 pt-(--header-height) has-data-pagina-error:flex has-data-pagina-error:flex-col">
            <Noticia />
            {children}
          </div>
          <Footer className="con-app-shell:hidden" />
        </MateriasVigentesProvider>
      </body>
    </html>
  );
}
