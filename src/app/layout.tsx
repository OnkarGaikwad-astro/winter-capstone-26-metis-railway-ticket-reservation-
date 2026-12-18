import type { Metadata } from "next";
import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { AppProvider } from "@/components/ThemeProvider";
import { Navbar } from "@/components/Navbar";
import { AuthModal } from "@/components/AuthModal";
import { PageTransition } from "@/components/PageTransition";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  weight: ["500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "VeloRail — Railway Ticket Reservation",
  description:
    "Concurrency-safe railway ticket reservation system. METIS Winter Project, IIT Gandhinagar.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${jakarta.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <body className="antialiased selection:bg-[var(--accent-blue-soft)]">
        {/* Coastal Cerulean & Warm Apricot Ambient Depth */}
        <div className="fixed inset-0 -z-10 overflow-hidden pointer-events-none">
          <div
            className="ambient-blob-a absolute -top-40 -left-24 w-[600px] h-[600px] rounded-full blur-3xl opacity-28"
            style={{
              background: "radial-gradient(circle, #0284C7 0%, transparent 70%)",
            }}
          />
          <div
            className="ambient-blob-b absolute top-1/4 -right-28 w-[560px] h-[560px] rounded-full blur-3xl opacity-22"
            style={{
              background: "radial-gradient(circle, #0D9488 0%, transparent 70%)",
            }}
          />
          <div
            className="ambient-blob-a absolute -bottom-44 left-1/3 w-[540px] h-[540px] rounded-full blur-3xl opacity-22"
            style={{
              background: "radial-gradient(circle, #F59E0B 0%, transparent 70%)",
            }}
          />
        </div>

        <AppProvider>
          <Navbar />
          <main className="mx-auto max-w-6xl px-4 sm:px-6 pt-8 pb-24">
            <PageTransition>{children}</PageTransition>
          </main>
          <AuthModal />
        </AppProvider>
      </body>
    </html>
  );
}
