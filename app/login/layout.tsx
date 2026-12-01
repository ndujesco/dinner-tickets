import type { Metadata } from "next";
import { eventOpenGraph } from "@/lib/metadata";

export const metadata: Metadata = {
  title: "Team access",
  alternates: { canonical: "/login" },
  openGraph: { ...eventOpenGraph, url: "/login" },
};

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return children;
}
