import type { Metadata } from "next";
import { KagePreview } from "./scene";

export const metadata: Metadata = {
  title: "Kage preview",
  description: "The original ThreeUI Kage temple experience, running locally in Codeverse.",
  robots: { index: false, follow: false },
};

export default function KagePreviewPage() {
  return <KagePreview />;
}
