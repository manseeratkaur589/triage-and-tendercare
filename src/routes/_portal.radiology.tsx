import { createFileRoute } from "@tanstack/react-router";
import { DoctorOnly } from "@/components/common";
import { RadiologyCopilot } from "@/components/modules/RadiologyCopilot";

export const Route = createFileRoute("/_portal/radiology")({
  head: () => ({
    meta: [
      { title: "Radiology Co-Pilot — MedVision OS" },
      { name: "description", content: "Voice and text guided segmentation on X-ray and CT images with confidence scores." },
      { property: "og:title", content: "Radiology Co-Pilot — MedVision OS" },
      { property: "og:description", content: "Voice and text guided segmentation on X-ray and CT images with confidence scores." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});

function Page() {
  return (
    <DoctorOnly>
      <RadiologyCopilot />
    </DoctorOnly>
  );
}
