import type { Metadata } from "next";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { Navbar } from "../components/Navbar";
import { AuthProvider } from "../context/AuthContext";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Krikbuzz Live — Real-Time Cricket Match Centre with AI",
  description:
    "Live ball-by-ball cricket scoreboards, WebSocket streaming, AI commentary, over predictions, fan chat, and grounded Ask the Match AI.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${plusJakarta.variable} ${jetbrainsMono.variable} dark`}>
      <body className="font-sans antialiased text-slate-100 selection:bg-sky-500/30 selection:text-sky-100">
        <AuthProvider>
          <div className="min-h-screen flex flex-col">
            <Navbar />
            <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 pb-24 lg:pb-12">
              {children}
            </main>
            <footer className="hidden lg:block border-t border-sky-500/10 bg-[#040814]/80 py-5 text-xs text-slate-500">
              <div className="max-w-7xl mx-auto px-8 flex items-center justify-between">
                <span>Krikbuzz Live &mdash; Real-Time Cricket Match Centre</span>
                <span>Powered by WebSockets, MongoDB &amp; Google Gemini AI</span>
              </div>
            </footer>
          </div>
        </AuthProvider>
      </body>
    </html>
  );
}
