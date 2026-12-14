import { createFileRoute } from "@tanstack/react-router";
import { Telemedicine } from "@/components/modules/Telemedicine";

export const Route = createFileRoute("/_portal/chat")({
  head: () => ({
    meta: [
      { title: "Consultation Chat — MedVision OS" },
      { name: "description", content: "Message your doctor or patient, share AI report cards and receive prescriptions." },
      { property: "og:title", content: "Consultation Chat — MedVision OS" },
      { property: "og:description", content: "Message your doctor or patient, share AI report cards and receive prescriptions." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Telemedicine,
});
