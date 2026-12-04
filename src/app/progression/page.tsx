import { Metadata } from "next";
import ProgressionClient from "./ProgressionClient";

export const metadata: Metadata = {
  title: "Ma progression",
  description: "Ton monde, ton rang et les compétences du programme que tu maîtrises sur Workyt.",
  alternates: { canonical: "https://workyt.fr/progression" },
};

export default function ProgressionPage() {
  return <ProgressionClient />;
}
