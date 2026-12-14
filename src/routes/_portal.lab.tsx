import { createFileRoute } from "@tanstack/react-router";
import { DoctorOnly } from "@/components/common";
import { LabSandbox } from "@/components/modules/LabSandbox";

export const Route = createFileRoute("/_portal/lab")({
  head: () => ({
    meta: [
      { title: "Lab Microscopy & Synthetic Data — MedVision OS" },
      { name: "description", content: "Count blood cells from smear photos and generate anonymised synthetic training images." },
      { property: "og:title", content: "Lab Microscopy & Synthetic Data — MedVision OS" },
      { property: "og:description", content: "Count blood cells from smear photos and generate anonymised synthetic training images." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});

function Page() {
  return (
    <DoctorOnly>
      <LabSandbox />
    </DoctorOnly>
  );
}
