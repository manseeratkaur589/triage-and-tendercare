import { createFileRoute, Outlet, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { useAuthRole } from "@/context/AuthRoleContext";

// Shared shell for both portals. Demo sessions need no account, so this layout
// only checks that a role is active; all private account data is protected by
// the database's access rules, not by this screen.
export const Route = createFileRoute("/_portal")({
  component: PortalLayout,
});

function PortalLayout() {
  const { role, ready } = useAuthRole();
  const navigate = useNavigate();
  useEffect(() => {
    if (ready && !role) void navigate({ to: "/", replace: true });
  }, [ready, role, navigate]);
  if (!role) return <div className="canvas-bg min-h-dvh bg-background" />;
  return (
    <AppShell>
      <Outlet />
    </AppShell>
  );
}
