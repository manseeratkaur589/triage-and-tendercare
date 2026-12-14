import { createFileRoute } from "@tanstack/react-router";
import { DoctorOnly } from "@/components/common";
import { ReportVerifier } from "@/components/modules/ReportVerifier";

export const Route = createFileRoute("/_portal/verifier")({
  head: () => ({
    meta: [
      { title: "Report Verifier — MedVision OS" },
      { name: "description", content: "Cross-check a draft clinical report against the scan and live vitals for contradictions." },
      { property: "og:title", content: "Report Verifier — MedVision OS" },
      { property: "og:description", content: "Cross-check a draft clinical report against the scan and live vitals for contradictions." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});

function Page() {
  return (
    <DoctorOnly>
      <ReportVerifier />
    </DoctorOnly>
  );
}
