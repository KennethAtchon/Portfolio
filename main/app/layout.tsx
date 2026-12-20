import type React from "react"
import type { Metadata, Viewport } from "next"
import { Bricolage_Grotesque, Geist_Mono, Inter } from "next/font/google"
import { person } from "@/data/profile"
import "./globals.css"

const bricolage = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-bricolage", display: "swap" })
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" })
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono", display: "swap" })

const description =
  "Kenneth Atchon is a Software Development Engineer II at Amazon in Seattle. Scroll a brick-built journey from Chicago to the Space Needle: sign-in, sessions, edge platforms on CloudFront and Lambda@Edge, Module Federation performance and React Native."

export const metadata: Metadata = {
  metadataBase: new URL(person.site),
  title: {
    default: "Kenneth Atchon · Built brick by brick",
    template: "%s · Kenneth Atchon",
  },
  description,
  keywords: [
    "Kenneth Atchon",
    "Software Engineer",
    "Amazon",
    "TypeScript",
    "React",
    "React Native",
    "AWS",
    "CloudFront",
    "Lambda@Edge",
    "Module Federation",
    "Webpack",
    "Authentication",
    "Seattle",
  ],
  authors: [{ name: person.name, url: person.site }],
  creator: person.name,
  openGraph: {
    title: "Kenneth Atchon · SDE II at Amazon",
    description,
    url: person.site,
    siteName: "Kenneth Atchon",
    type: "profile",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: "Kenneth Atchon · SDE II at Amazon",
    description,
  },
}

export const viewport: Viewport = {
  themeColor: "#ffcd03",
  colorScheme: "light",
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${bricolage.variable} ${inter.variable} ${geistMono.variable}`}>
      <body>{children}</body>
    </html>
  )
}
