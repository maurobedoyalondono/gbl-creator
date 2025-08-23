import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { ToastProvider } from "@/hooks/useToast";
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
  title: "GLB Creator - AI-Powered 3D Model Generation",
  description: "Transform your photos into stunning 3D models using advanced AI technology. Upload images and create professional GLB files for AR, VR, and 3D applications.",
  keywords: "3D model generation, photogrammetry, AI, GLB, GLTF, AR, VR, 3D scanning",
  authors: [{ name: "GLB Creator Team" }],
  viewport: "width=device-width, initial-scale=1",
  themeColor: "#3b82f6",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full">
      <head>
        <link rel="icon" href="/favicon.ico" />
        <meta name="robots" content="index, follow" />
        <meta name="googlebot" content="index, follow" />
        <meta property="og:title" content="GLB Creator - AI-Powered 3D Model Generation" />
        <meta property="og:description" content="Transform your photos into stunning 3D models using advanced AI technology." />
        <meta property="og:type" content="website" />
        <meta property="og:image" content="/og-image.png" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content="GLB Creator" />
        <meta name="twitter:description" content="Transform your photos into stunning 3D models using advanced AI technology." />
      </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased h-full bg-gray-50 text-gray-900 selection:bg-blue-100 selection:text-blue-900`}
      >
        <ToastProvider>
          <div id="root" className="min-h-full">
            {children}
          </div>
        </ToastProvider>
        
        {/* Global loading indicator */}
        <div id="loading-indicator" className="hidden fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center">
          <div className="bg-white rounded-lg p-6 shadow-xl">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500 mx-auto mb-4"></div>
            <p className="text-gray-600 text-center">Loading...</p>
          </div>
        </div>

        {/* Toast notifications container */}
        <div id="toast-container" className="fixed top-4 right-4 z-50 space-y-2"></div>
      </body>
    </html>
  );
}
