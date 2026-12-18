import type { Metadata } from "next";
import "./globals.css";
import { AppProvider } from "@/components/ThemeProvider";
import { Navbar } from "@/components/Navbar";
import { AuthModal } from "@/components/AuthModal";

export const metadata: Metadata = {
  title: "VeloRail — Precision Railway Reservation",
  description:
    "Concurrency-safe railway ticket reservation system with Apple Liquid Glass design. METIS Winter Project, IIT Gandhinagar.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="antialiased selection:bg-[var(--accent-blue-soft)]">
        {/* Vibrant Sunrise Silk Gradient Mesh Blobs */}
        <div className="fixed inset-0 -z-10 overflow-hidden pointer-events-none">
          <div
            className="ambient-blob-a absolute -top-36 -left-24 w-[620px] h-[620px] rounded-full blur-3xl opacity-35 dark:opacity-35"
            style={{
              background: "radial-gradient(circle, #06B6D4 0%, transparent 70%)",
            }}
          />
          <div
            className="ambient-blob-b absolute top-1/5 -right-28 w-[600px] h-[600px] rounded-full blur-3xl opacity-28 dark:opacity-32"
            style={{
              background: "radial-gradient(circle, #6366F1 0%, transparent 70%)",
            }}
          />
          <div
            className="ambient-blob-a absolute -bottom-44 left-1/4 w-[560px] h-[560px] rounded-full blur-3xl opacity-25 dark:opacity-24"
            style={{
              background: "radial-gradient(circle, #FB7185 0%, transparent 70%)",
            }}
          />
          <div
            className="ambient-blob-b absolute bottom-1/4 right-1/4 w-[460px] h-[460px] rounded-full blur-3xl opacity-25 dark:opacity-22"
            style={{
              background: "radial-gradient(circle, #F59E0B 0%, transparent 70%)",
            }}
          />
        </div>

        <AppProvider>
          <Navbar />
          <main className="mx-auto max-w-6xl px-4 sm:px-6 pt-8 pb-24">
            {children}
          </main>
          <AuthModal />
        </AppProvider>
      </body>
    </html>
  );
}
