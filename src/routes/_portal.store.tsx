import { createFileRoute } from "@tanstack/react-router";
import { CareStore } from "@/components/modules/CareStore";

export const Route = createFileRoute("/_portal/store")({
  head: () => ({
    meta: [
      { title: "Care & Equipment Store — MedVision OS" },
      { name: "description", content: "Order prescribed medicines and home health devices and track delivery." },
      { property: "og:title", content: "Care & Equipment Store — MedVision OS" },
      { property: "og:description", content: "Order prescribed medicines and home health devices and track delivery." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CareStore,
});
