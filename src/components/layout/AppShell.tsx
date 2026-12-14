import { Link, useLocation } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { FileCheck2, FlaskConical, LayoutDashboard, LogOut, MessagesSquare, MoreHorizontal, PanelLeftClose, PanelLeftOpen, ScanLine, ScanSearch, ShoppingBag, type LucideIcon } from "lucide-react";
import { useState, type ReactNode } from "react";
import { BottomSheet, spring } from "@/components/common";
import { VitalsBar } from "@/components/modules/VitalsBar";
import { Button } from "@/components/ui/button";
import { useAuthRole, type Role } from "@/context/AuthRoleContext";
import { useLanguage, type TKey } from "@/context/LanguageContext";
import { usePersistentState } from "@/context/usePersistentState";
import { cn } from "@/lib/utils";
import { LanguageSwitcher, Logo, RoleSwitcher, ThemeToggle } from "./Controls";

type NavTo = "/dashboard" | "/dermatology" | "/radiology" | "/verifier" | "/lab" | "/chat" | "/store";
const NAV: { to: NavTo; key: TKey; icon: LucideIcon; roles: Role[] }[] = [
  { to: "/dashboard", key: "nav.dashboard", icon: LayoutDashboard, roles: ["doctor", "patient"] },
  { to: "/dermatology", key: "nav.dermatology", icon: ScanLine, roles: ["doctor", "patient"] },
  { to: "/radiology", key: "nav.radiology", icon: ScanSearch, roles: ["doctor"] },
  { to: "/verifier", key: "nav.verifier", icon: FileCheck2, roles: ["doctor"] },
  { to: "/lab", key: "nav.lab", icon: FlaskConical, roles: ["doctor"] },
  { to: "/chat", key: "nav.chat", icon: MessagesSquare, roles: ["doctor", "patient"] },
  { to: "/store", key: "nav.store", icon: ShoppingBag, roles: ["doctor", "patient"] },
];

export function AppShell({ children }: { children: ReactNode }) {
  const { role, signOut } = useAuthRole();
  const { t } = useLanguage();
  const { pathname } = useLocation();
  const [collapsed, setCollapsed] = usePersistentState("mv.sidebar", false);
  const [more, setMore] = useState(false);
  const items = NAV.filter((n) => role && n.roles.includes(role));
  const primary = items.length > 5 ? items.slice(0, 4) : items;
  const label = (n: (typeof NAV)[number]) => (n.to === "/store" && role === "doctor" ? t("nav.carePlans") : t(n.key));

  return (
    <div data-role={role ?? undefined} className="canvas-bg flex min-h-dvh bg-background text-foreground">
      {/* Desktop / tablet: collapsible clinical sidebar */}
      <motion.aside animate={{ width: collapsed ? 76 : 236 }} transition={spring} className="sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-glass-border bg-sidebar/70 p-3 backdrop-blur-xl md:flex">
        <div className="flex h-12 items-center px-2">
          <Logo compact={collapsed} />
        </div>
        <nav className="mt-4 flex flex-1 flex-col gap-1">
          {items.map((n) => (
            <Link
              key={n.to}
              to={n.to}
              title={label(n)}
              className="group relative flex h-11 items-center gap-3 overflow-hidden rounded-xl px-3.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
              activeProps={{ className: "text-foreground bg-role/15 ring-1 ring-role/40" }}
            >
              <n.icon className="size-[18px] shrink-0 group-[.active]:text-role" />
              {!collapsed && <span className="truncate">{label(n)}</span>}
            </Link>
          ))}
        </nav>
        <Button variant="ghost" size="sm" className="justify-start gap-3 px-3.5" onClick={() => setCollapsed(!collapsed)} aria-label={t("nav.collapse")}>
          {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
          {!collapsed && t("nav.collapse")}
        </Button>
        <Button variant="ghost" size="sm" className="justify-start gap-3 px-3.5" onClick={signOut} aria-label={t("nav.signOut")}>
          <LogOut />
          {!collapsed && t("nav.signOut")}
        </Button>
      </motion.aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center gap-2 border-b border-glass-border bg-background/75 px-3 py-2 backdrop-blur-xl md:px-6">
          <div className="md:hidden">
            <Logo compact />
          </div>
          <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
            <RoleSwitcher />
            <LanguageSwitcher />
            <ThemeToggle />
            <Button variant="glass" size="icon" className="md:hidden" onClick={signOut} aria-label={t("nav.signOut")}>
              <LogOut />
            </Button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1400px] flex-1 px-3 pb-28 pt-3 md:px-6 md:pb-10 md:pt-5">
          <VitalsBar />
          <motion.div key={pathname + (role ?? "")} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={spring} className="mt-4">
            {children}
          </motion.div>
        </main>
      </div>

      {/* Phones: thumb-friendly floating bottom navigation */}
      <nav className="glass fixed inset-x-3 bottom-3 z-40 flex items-stretch justify-around rounded-3xl p-1.5 md:hidden" style={{ marginBottom: "env(safe-area-inset-bottom)" }}>
        {primary.map((n) => (
          <Link key={n.to} to={n.to} className="flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl text-[10px] text-muted-foreground" activeProps={{ className: "bg-role/20 text-role" }}>
            <n.icon className="size-5" />
            <span className="max-w-full truncate px-1">{label(n)}</span>
          </Link>
        ))}
        {items.length > primary.length && (
          <button type="button" onClick={() => setMore(true)} className="flex min-h-12 flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl text-[10px] text-muted-foreground">
            <MoreHorizontal className="size-5" />
            {t("nav.more")}
          </button>
        )}
      </nav>
      <BottomSheet open={more} onClose={() => setMore(false)} title={t("nav.more")}>
        <div className="grid grid-cols-2 gap-2">
          {items.map((n) => (
            <Link key={n.to} to={n.to} onClick={() => setMore(false)} className="flex min-h-14 items-center gap-3 rounded-2xl border border-border px-4 text-sm" activeProps={{ className: "border-role/60 bg-role/15 text-role" }}>
              <n.icon className="size-5 shrink-0" /> {label(n)}
            </Link>
          ))}
        </div>
      </BottomSheet>
    </div>
  );
}
