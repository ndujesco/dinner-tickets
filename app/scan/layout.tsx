import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Door check-in",
  description: "Team check-in for December Unscripted. Scan each guest’s pass once at the entrance.",
  alternates: { canonical: "/scan" },
};

export default function ScanLayout({ children }: { children: React.ReactNode }) {
  return children;
}
