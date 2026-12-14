import { motion } from "framer-motion";
import { Activity, Check, PackageCheck, Pill, ShoppingCart, Stethoscope, Truck, UserRound } from "lucide-react";
import { toast } from "sonner";
import { Chip, GlassCard, spring } from "@/components/common";
import { Button } from "@/components/ui/button";
import { useAuthRole } from "@/context/AuthRoleContext";
import { useCare, type Order, type Prescription, type ReportCard } from "@/context/CareContext";
import { useLanguage } from "@/context/LanguageContext";
import { catalogItem, money } from "@/lib/catalog";
import { ORDER_STEPS, orderStatus } from "@/lib/clinical";
import { cn } from "@/lib/utils";

const TONE = { ok: "text-teal", warn: "text-amber", alert: "text-coral" } as const;
const STEP_ICON = { confirmed: Check, dispatched: PackageCheck, outForDelivery: Truck } as const;

export function ReportCardView({ card }: { card: ReportCard }) {
  const { t } = useLanguage();
  return (
    <div className="w-64 max-w-full overflow-hidden rounded-xl border border-cyan/40 bg-background/60">
      <div className="flex items-center gap-2 border-b border-border px-3 py-2 text-xs font-semibold text-cyan">
        <Activity className="size-3.5" /> {t(`card.${card.type}`)}
      </div>
      <div className="flex gap-3 p-3">
        {card.image && <img src={card.image} alt="" className="size-16 shrink-0 rounded-lg object-cover" />}
        <dl className="min-w-0 flex-1 space-y-1 text-xs">
          {card.rows.map((r, i) => (
            <div key={i} className="flex justify-between gap-2">
              <dt className="truncate text-muted-foreground">{t(r.label)}</dt>
              <dd className={cn("font-mono font-semibold", r.tone && TONE[r.tone])}>{r.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}

export function OrderTracker({ order }: { order: Order }) {
  const { t } = useLanguage();
  const { now } = useCare();
  const current = ORDER_STEPS.indexOf(orderStatus(order.at, now));
  return (
    <div className="mt-3">
      <div className="flex items-center">
        {ORDER_STEPS.map((s, i) => {
          const Icon = STEP_ICON[s];
          const done = i <= current;
          return (
            <div key={s} className="flex flex-1 items-center last:flex-none">
              <motion.div animate={{ scale: i === current ? 1.12 : 1 }} transition={spring} className={cn("grid size-8 shrink-0 place-items-center rounded-full border", done ? "border-teal bg-teal text-on-accent" : "border-border text-muted-foreground")}>
                <Icon className="size-4" />
              </motion.div>
              {i < ORDER_STEPS.length - 1 && (
                <div className="mx-1 h-0.5 flex-1 overflow-hidden rounded bg-muted">
                  <motion.div className="h-full bg-teal" animate={{ width: i < current ? "100%" : "0%" }} transition={{ duration: 0.6 }} />
                </div>
              )}
            </div>
          );
        })}
      </div>
      <div className="mt-1.5 flex justify-between text-[10px]">
        {ORDER_STEPS.map((s, i) => (
          <span key={s} className={cn(i <= current ? "font-semibold text-teal" : "text-muted-foreground")}>
            {t(`status.${s}`)}
          </span>
        ))}
      </div>
    </div>
  );
}

export function RxCard({ rx }: { rx: Prescription }) {
  const { t } = useLanguage();
  const { role } = useAuthRole();
  const { orderFor, placeOrder } = useCare();
  const order = orderFor(rx.id);
  const total = rx.items.reduce((s, it) => s + (catalogItem(it.itemId)?.price ?? 0), 0);
  return (
    <div className="w-72 max-w-full rounded-xl border border-indigo/50 bg-background/60 p-3">
      <div className="flex items-center gap-2 text-xs font-semibold text-indigo">
        <Pill className="size-3.5" /> {t("rx.title")}
      </div>
      <ul className="mt-2 space-y-2 text-sm">
        {rx.items.map((it) => (
          <li key={it.itemId} className="flex justify-between gap-3">
            <span className="min-w-0">
              <span className="block font-medium">{t(`item.${it.itemId}`)}</span>
              {(it.dosage || it.schedule) && <span className="block text-xs text-muted-foreground">{[it.dosage, it.schedule].filter(Boolean).join(" · ")}</span>}
            </span>
            <span className="shrink-0 font-mono text-xs text-muted-foreground">{money(catalogItem(it.itemId)?.price ?? 0)}</span>
          </li>
        ))}
      </ul>
      {rx.note && <p className="mt-2 rounded-lg bg-muted/60 p-2 text-xs">{rx.note}</p>}
      {order ? (
        <OrderTracker order={order} />
      ) : role === "patient" ? (
        <Button
          variant="teal"
          className="mt-3 w-full"
          onClick={() => {
            placeOrder(rx.items.map((i) => i.itemId), total, rx.id);
            toast.success(t("store.ordered"));
          }}
        >
          <ShoppingCart /> {t("rx.order")} · {money(total)}
        </Button>
      ) : (
        <p className="mt-3 text-xs text-muted-foreground">{t("rx.awaiting")}</p>
      )}
    </div>
  );
}

/** Account mode only: patients choose their doctor, doctors pick which patient is open. */
export function CarePartner() {
  const { t } = useLanguage();
  const { role, doctorId } = useAuthRole();
  const { cloud, doctors, patients, patientId, setActivePatient, chooseDoctor } = useCare();
  if (!cloud) return null;
  if (role === "patient") {
    const mine = doctors.find((d) => d.id === doctorId);
    return (
      <GlassCard className="mb-4">
        <div className="mb-2 flex items-center gap-2 text-sm font-semibold">
          <Stethoscope className="size-4 text-indigo" /> {mine ? t("partner.yourDoctor", { name: mine.name }) : t("partner.choose")}
        </div>
        {doctors.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("partner.noDoctors")}</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {doctors.map((d) => (
              <Chip key={d.id} active={d.id === doctorId} tone="indigo" onClick={() => void chooseDoctor(d.id).catch(() => toast.error(t("common.error")))}>
                {d.name}
              </Chip>
            ))}
          </div>
        )}
      </GlassCard>
    );
  }
  return (
    <GlassCard className="mb-4">
      <div className="mb-2 flex items-center gap-2 text-sm font-semibold">
        <UserRound className="size-4 text-teal" /> {t("partner.patients")}
      </div>
      {patients.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("partner.noPatients")}</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {patients.map((p) => (
            <Chip key={p.id} active={p.id === patientId} tone="teal" onClick={() => setActivePatient(p.id)}>
              {p.name}
            </Chip>
          ))}
        </div>
      )}
    </GlassCard>
  );
}
