import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { ConvexClientProvider } from "@/components/convex-client-provider";
import { PwaRegister } from "@/components/pwa-register";
import { ThemeController } from "@/components/theme-controller";
import Script from "next/script";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "MitiTask — Recurring tasks by BS date",
    template: "%s · MitiTask",
  },
  description: "Keep recurring tasks in rhythm with the Bikram Sambat calendar.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <meta name="theme-color" content="#101317" />
        <Script id="mititask-theme-bootstrap" strategy="beforeInteractive">
          {`(function(){try{var p=localStorage.getItem("mititask.theme");var d=p==="dark"||(p!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("dark",d);document.documentElement.classList.toggle("light",!d);var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute("content",d?"#101317":"#f7f5ef")}catch(_){}})();`}
        </Script>
      </head>
      <body className="min-h-full flex flex-col">
        <ConvexClientProvider><ThemeController /><PwaRegister />{children}</ConvexClientProvider>
      </body>
    </html>
  );
}
