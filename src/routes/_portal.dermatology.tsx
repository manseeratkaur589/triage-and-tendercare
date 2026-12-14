import { createFileRoute } from "@tanstack/react-router";
import { DermStudio } from "@/components/modules/DermStudio";

export const Route = createFileRoute("/_portal/dermatology")({
  head: () => ({
    meta: [
      { title: "Dermatology & Wound Studio — MedVision OS" },
      { name: "description", content: "Measure chronic wounds with coin calibration, score psoriasis with PASI and analyse skin lesions." },
      { property: "og:title", content: "Dermatology & Wound Studio — MedVision OS" },
      { property: "og:description", content: "Measure chronic wounds with coin calibration, score psoriasis with PASI and analyse skin lesions." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DermStudio,
});
