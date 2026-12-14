import { createFileRoute } from "@tanstack/react-router";
import { Dashboard } from "@/components/modules/Dashboard";

export const Route = createFileRoute("/_portal/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard — MedVision OS" },
      { name: "description", content: "Interactive 3D anatomy, live vitals and the triage queue for patients and clinicians." },
      { property: "og:title", content: "Dashboard — MedVision OS" },
      { property: "og:description", content: "Interactive 3D anatomy, live vitals and the triage queue for patients and clinicians." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Dashboard,
});
