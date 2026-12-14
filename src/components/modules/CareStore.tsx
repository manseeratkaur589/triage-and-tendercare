import { Link } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { AlarmClock, HeartPulse, Pill, ShoppingBag, ShoppingCart } from "lucide-react";
import { toast } from "sonner";
import { GlassCard, ModuleHeader, spring } from "@/components/common";
import { CarePartner, OrderTracker, RxCard } from "@/components/modules/CareCards";
import { Button } from "@/components/ui/button";
import { useAuthRole } from "@/context/AuthRoleContext";
import { useCare } from "@/context/CareContext";
import { useLanguage } from "@/context/LanguageContext";
import { CATALOG, catalogItem, money } from "@/lib/catalog";

type DeviceId = "oximeter" | "thermometer" | "dressing" | "bpcuff" | "glucometer" | "nebulizer";

export function CareStore() {
  const { t } = useLanguage();
  const { role } = useAuthRole();
  const { prescriptions, orders, placeOrder, cloud, patientId } = useCare();
  const isPatient = role === "patient";
  const reminders = prescriptions.flatMap((rx) => rx.items.filter((i) => catalogItem(i.itemId)?.kind === "med" && (i.dosage || i.schedule)).map((i) => ({ ...i, key: rx.id + i.itemId })));
  const standalone = orders.filter((o) => !o.rxId);

  return (
    <div>
      <ModuleHeader title={t(isPatient ? "store.title" : "store.titleDoctor")} subtitle={t(isPatient ? "store.subtitle" : "store.subtitleDoctor")} icon={<ShoppingBag />}>
        {!isPatient && (
          <Button variant="indigo" asChild>
            <Link to="/chat">
              <Pill /> {t("rx.issue")}
            </Link>
          </Button>
        )}
      </ModuleHeader>
      <CarePartner />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <div className="space-y-4">
          <GlassCard>
            <h2 className="mb-3 text-sm font-semibold">{t("store.prescriptions")}</h2>
            {prescriptions.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t(isPatient ? "store.noRx" : "store.noRxDoctor")}</p>
            ) : (
              <div className="flex flex-wrap gap-3">
                {[...prescriptions].reverse().map((rx) => (
                  <RxCard key={rx.id} rx={rx} />
                ))}
              </div>
            )}
          </GlassCard>

          <GlassCard>
            <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold">
              <AlarmClock className="size-4 text-amber" /> {t("store.reminders")}
            </h2>
            {reminders.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("store.noReminders")}</p>
            ) : (
              <ul className="space-y-2">
                {reminders.map((r) => (
                  <li key={r.key} className="flex items-center justify-between gap-3 rounded-xl bg-background/40 p-3 text-sm">
                    <span className="font-medium">{t(`item.${r.itemId}`)}</span>
                    <span className="text-right text-xs text-muted-foreground">{[r.dosage, r.schedule].filter(Boolean).join(" · ")}</span>
                  </li>
                ))}
              </ul>
            )}
          </GlassCard>

          {standalone.length > 0 && (
            <GlassCard>
              <h2 className="mb-3 text-sm font-semibold">{t("store.orders")}</h2>
              <div className="space-y-3">
                {[...standalone].reverse().map((o) => (
                  <div key={o.id} className="rounded-xl border border-border p-3">
                    <div className="flex justify-between gap-3 text-sm">
                      <span>{o.itemIds.map((id) => t(`item.${id}`)).join(", ")}</span>
                      <span className="font-mono text-xs text-muted-foreground">{money(o.total)}</span>
                    </div>
                    <OrderTracker order={o} />
                  </div>
                ))}
              </div>
            </GlassCard>
          )}
        </div>

        <GlassCard className="self-start">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold">
            <HeartPulse className="size-4 text-teal" /> {t("store.catalog")}
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {CATALOG.filter((c) => c.kind === "device").map((c, i) => (
              <motion.div key={c.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ ...spring, delay: i * 0.04 }} className="flex flex-col rounded-xl border border-border bg-background/40 p-3">
                <div className="font-medium">{t(`item.${c.id}`)}</div>
                <p className="mt-1 flex-1 text-xs text-muted-foreground">{t(`item.${c.id as DeviceId}.desc`)}</p>
                <div className="mt-3 flex items-center justify-between">
                  <span className="font-mono text-lg font-semibold text-teal">{money(c.price)}</span>
                  {isPatient && (
                    <Button
                      variant="teal"
                      size="sm"
                      disabled={cloud && !patientId}
                      onClick={() => {
                        placeOrder([c.id], c.price);
                        toast.success(t("store.ordered"));
                      }}
                    >
                      <ShoppingCart /> {t("store.order")}
                    </Button>
                  )}
                </div>
              </motion.div>
            ))}
          </div>
          <p className="mt-3 text-xs text-muted-foreground">{t("store.demoNote")}</p>
        </GlassCard>
      </div>
    </div>
  );
}
