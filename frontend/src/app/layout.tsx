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
  title: "PITCHPULSE — Every Ball. Every Moment. Every Emotion.",
  description:
    "PITCHPULSE is a real-time cricket match centre featuring WebSocket ball-by-ball scoreboards, AI broadcast commentary, over predictions, fan chat, and grounded Ask the Match AI.",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "32x32" },
      { url: "/icon.svg", type: "image/svg+xml" },
    ],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${plusJakarta.variable} ${jetbrainsMono.variable} dark`}>
      <body className="font-sans antialiased text-slate-100 selection:bg-cyan-500/30 selection:text-cyan-100">
        <AuthProvider>
          <div className="min-h-screen flex flex-col overflow-x-hidden">
            <Navbar />
            <main className="flex-1 w-full max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-24 lg:pb-12 min-w-0">
              {children}
            </main>
            <footer className="hidden lg:block border-t border-sky-500/15 bg-[#040814]/90 py-6 text-xs text-slate-400">
              <div className="max-w-[1440px] mx-auto px-8 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <span className="font-bold tracking-tight text-white">
                    PITCH<span className="text-sky-400">PULSE</span>
                  </span>
                  <span className="text-slate-600">&bull;</span>
                  <span>Every Ball. Every Moment. Every Emotion.</span>
                </div>
                <span className="text-slate-500">
                  Real-Time Cricket Telemetry &bull; WebSockets &bull; MongoDB &bull; Google Gemini AI
                </span>
              </div>
            </footer>
          </div>
        </AuthProvider>
      </body>
    </html>
  );
}
