import type { Metadata, Viewport } from "next";
import { Inter, Manrope } from "next/font/google";
import "./globals.css";
import { ToastProvider } from "@/components/ui/toast";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "OFFSCRIPT — Meet beyond your circle.",
    template: "%s | OFFSCRIPT",
  },
  description:
    "A campus-exclusive social discovery and library study-partner platform for NIT Jalandhar students. Good things happen between chapters.",
};

export const viewport: Viewport = {
  themeColor: "#17252C",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${manrope.variable}`}>
      <body className="min-h-screen bg-[#F5F3EE] text-[#263238] selection:bg-[#DAD3E8] selection:text-[#17252C]">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
