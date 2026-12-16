import type { Metadata } from "next";
import "@fontsource-variable/inter";
import "./globals.css";

export const metadata: Metadata = {
  title: "JobPilot — Job Search Dashboard",
  description: "Find roles that fit your skills and eligibility. Organize your job search in one place.",
};

export default function RootLayout({ children }: {children: React.ReactNode}) {
  return <html lang="en"><body>{children}</body></html>;
}
