import { motion } from "framer-motion";
import { Languages, Moon, Stethoscope, Sun, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { spring } from "@/components/common";
import { useAuthRole, type Role } from "@/context/AuthRoleContext";
import { LANGUAGES, useLanguage } from "@/context/LanguageContext";
import { useTheme } from "@/context/ThemeContext";
import { cn } from "@/lib/utils";

export function LanguageSwitcher() {
  const { lang, setLang, t } = useLanguage();
  const current = LANGUAGES.find((l) => l.code === lang);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="glass" size="sm" aria-label={t("common.language")} className="gap-1.5 px-2.5">
          <Languages /> <span className="font-semibold">{current?.short}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {LANGUAGES.map((l) => (
          <DropdownMenuItem key={l.code} onSelect={() => setLang(l.code)} className={cn(l.code === lang && "text-role")}>
            <span className="w-7 font-mono text-xs text-muted-foreground">{l.short}</span>
            {l.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function ThemeToggle() {
  const { theme, toggle } = useTheme();
  const { t } = useLanguage();
  return (
    <Button variant="glass" size="icon" onClick={toggle} aria-label={t("common.theme")}>
      {theme === "dark" ? <Sun /> : <Moon />}
    </Button>
  );
}

/** Persistent badge for jumping between Doctor View and Patient View during demos. */
export function RoleSwitcher() {
  const { role, signIn } = useAuthRole();
  const { t } = useLanguage();
  const items: { r: Role; label: string; icon: typeof Stethoscope; on: string }[] = [
    { r: "doctor", label: t("role.doctorView"), icon: Stethoscope, on: "bg-indigo" },
    { r: "patient", label: t("role.patientView"), icon: UserRound, on: "bg-teal" },
  ];
  return (
    <div role="group" aria-label={t("role.switch")} className="glass flex rounded-full p-0.5">
      {items.map(({ r, label, icon: Icon, on }) => (
        <button
          key={r}
          type="button"
          aria-pressed={role === r}
          onClick={() => role !== r && signIn(r)}
          className={cn("relative flex min-h-8 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold transition-colors sm:px-3", role === r ? "text-on-accent" : "text-muted-foreground hover:text-foreground")}
        >
          {role === r && <motion.span layoutId="role-pill" className={cn("absolute inset-0 rounded-full", on)} transition={spring} />}
          <Icon className="relative size-3.5" />
          <span className="relative hidden min-[420px]:inline">{label}</span>
        </button>
      ))}
    </div>
  );
}

export function Logo({ compact }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-2 font-display font-semibold tracking-tight">
      <span className="relative grid size-8 place-items-center rounded-lg bg-role/15 text-role">
        <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M2 12h4l2-6 4 12 3-9 2 3h5" />
        </svg>
      </span>
      {!compact && (
        <span>
          MedVision <span className="text-role">OS</span>
        </span>
      )}
    </span>
  );
}
