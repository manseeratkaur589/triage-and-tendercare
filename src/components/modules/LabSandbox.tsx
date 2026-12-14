import { motion } from "framer-motion";
import { Download, FileJson, FlaskConical, Microscope, ShieldCheck, Sparkles, TriangleAlert } from "lucide-react";
import { useState } from "react";
import { Chip, download, GlassCard, ImagePicker, ModuleHeader, ScanViewport, SimBadge, spring, Stat } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useLanguage } from "@/context/LanguageContext";
import { detectCells, generateSynthetic, type CellResult, type ImagePayload } from "@/lib/api";
import { drawLesion, drawMask, drawPsoriasis, drawSmear, drawWound, drawXray, toCoco, type Box, type LabeledPolygon, type XrayPathology } from "@/lib/synth";
import { cn } from "@/lib/utils";

const CELL = {
  rbc: { box: "border-teal", chip: "teal", text: "text-teal" },
  wbc: { box: "border-indigo", chip: "indigo", text: "text-indigo" },
  platelet: { box: "border-amber", chip: "amber", text: "text-amber" },
  malaria: { box: "border-coral bg-coral/20", chip: "coral", text: "text-coral" },
} as const;
type CellCls = keyof typeof CELL;

function Microscopy() {
  const { t } = useLanguage();
  const [image, setImage] = useState<ImagePayload | null>(null);
  const [result, setResult] = useState<CellResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState<Record<CellCls, boolean>>({ rbc: true, wbc: true, platelet: true, malaria: true });

  const analyze = async (img: ImagePayload, truth?: Box[]) => {
    setImage(img);
    setResult(null);
    setBusy(true);
    try {
      setResult(await detectCells(img, truth));
    } finally {
      setBusy(false);
    }
  };
  const sample = (seed: number, malaria: boolean, anemia: boolean) => {
    const s = drawSmear(seed, { malaria, anemia });
    void analyze(s, s.boxes);
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      <GlassCard className="space-y-3">
        <ImagePicker
          onImage={(img) => void analyze(img)}
          samples={[
            { label: t("lab.sample.normal"), onPick: () => sample(11, false, false) },
            { label: t("lab.sample.malaria"), onPick: () => sample(23, true, false) },
            { label: t("lab.sample.anemia"), onPick: () => sample(37, false, true) },
          ]}
        />
        {image ? (
          <ScanViewport image={image} scanning={busy} className="mx-auto max-w-[560px]">
            {result?.boxes.map(
              (b, i) =>
                show[b.cls] && (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, scale: 1.4 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ ...spring, delay: Math.min(i * 0.008, 0.6) }}
                    className={cn("absolute rounded-[3px] border-[1.5px]", CELL[b.cls].box)}
                    style={{ left: `${b.x * 100}%`, top: `${b.y * 100}%`, width: `${b.w * 100}%`, height: `${b.h * 100}%` }}
                  />
                ),
            )}
          </ScanViewport>
        ) : (
          <div className="grid aspect-[4/3] place-items-center rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">{t("lab.empty")}</div>
        )}
        <div className="flex flex-wrap gap-2">
          {(Object.keys(CELL) as CellCls[]).map((c) => (
            <Chip key={c} active={show[c]} tone={CELL[c].chip} onClick={() => setShow({ ...show, [c]: !show[c] })}>
              {t(`cell.${c}`)}
            </Chip>
          ))}
        </div>
      </GlassCard>

      <div className="space-y-4">
        {!result && <GlassCard className="text-sm text-muted-foreground">{busy ? t("common.analyzing") : t("lab.waiting")}</GlassCard>}
        {result && (
          <>
            <GlassCard>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-semibold">{t("lab.counts")}</h2>
                <SimBadge simulated={result.simulated} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                {(Object.keys(CELL) as CellCls[]).map((c) => (
                  <Stat key={c} label={t(`cell.${c}`)} value={result.counts[c]} tone={CELL[c].text} />
                ))}
              </div>
              <div className="mt-2 font-mono text-[11px] text-muted-foreground">{result.model}</div>
            </GlassCard>
            <GlassCard className="space-y-2">
              <h2 className="text-sm font-semibold">{t("lab.flags")}</h2>
              {(["anemia", "infection", "malaria"] as const).map((f) => (
                <div key={f} className={cn("flex items-center gap-2 rounded-xl border p-3 text-sm", result.flags[f] ? "border-coral bg-coral/15 text-coral" : "border-border text-muted-foreground")}>
                  {result.flags[f] ? <TriangleAlert className="size-4" /> : <ShieldCheck className="size-4 text-teal" />}
                  {t(result.flags[f] ? `lab.flag.${f}.yes` : `lab.flag.${f}.no`)}
                </div>
              ))}
              <p className="text-xs text-muted-foreground">{t("common.disclaimer")}</p>
            </GlassCard>
          </>
        )}
      </div>
    </div>
  );
}

const PATHOLOGIES = { xray: ["nodule", "effusion", "pneumonia", "normal"], skin: ["wound", "lesion", "psoriasis"] } as const;
const MASK_COLORS: Record<string, string> = { nodule: "#ffffff", effusion: "#00c8ff", opacity: "#ffd000", granulation: "#14b8a6", slough: "#f5c542", necrotic: "#f43f5e", lesion: "#ffffff", plaque: "#f43f5e" };
interface SynthItem {
  name: string;
  image: string;
  mask: string;
  polys: LabeledPolygon[];
}

function SyntheticData() {
  const { t } = useLanguage();
  const [modality, setModality] = useState<"xray" | "skin">("xray");
  const [pathology, setPathology] = useState<string>("nodule");
  const [severity, setSeverity] = useState(2);
  const [count, setCount] = useState(4);
  const [items, setItems] = useState<SynthItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [simulated, setSimulated] = useState(true);

  const generate = async () => {
    setBusy(true);
    try {
      const res = await generateSynthetic({ modality, pathology, severity, count });
      setSimulated(res.simulated);
      const out: SynthItem[] = res.seeds.map((seed, i) => {
        const scene =
          modality === "xray"
            ? (() => {
                const s = drawXray(pathology as XrayPathology, severity, seed);
                return { src: s.src, polys: s.targets.filter((p) => p.label in MASK_COLORS) };
              })()
            : (() => {
                const s = pathology === "wound" ? drawWound(severity, seed) : pathology === "lesion" ? drawLesion(severity, seed) : drawPsoriasis(severity, seed);
                return { src: s.src, polys: s.regions };
              })();
        return { name: `${modality}_${pathology}_s${severity}_${String(i + 1).padStart(3, "0")}`, image: scene.src, mask: drawMask(scene.polys, MASK_COLORS), polys: scene.polys };
      });
      setItems(out);
    } finally {
      setBusy(false);
    }
  };
  const coco = () => {
    const cats = [...new Set(items.flatMap((i) => i.polys.map((p) => p.label)))];
    const json = toCoco(items.map((i) => ({ file_name: `${i.name}.png`, width: 512, height: 512, polys: i.polys })), cats);
    download(`data:application/json;charset=utf-8,${encodeURIComponent(JSON.stringify(json, null, 2))}`, "annotations_coco.json");
  };
  const all = () => {
    items.forEach((it, i) => {
      window.setTimeout(() => download(it.image, `${it.name}.png`), i * 350);
      window.setTimeout(() => download(it.mask, `${it.name}_mask.png`), i * 350 + 170);
    });
    window.setTimeout(coco, items.length * 350 + 200);
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
      <GlassCard className="space-y-4 self-start">
        <div>
          <div className="mb-1.5 text-xs text-muted-foreground">{t("synth.modality")}</div>
          <div className="flex gap-2">
            {(["xray", "skin"] as const).map((m) => (
              <Chip key={m} active={modality === m} onClick={() => (setModality(m), setPathology(PATHOLOGIES[m][0]))}>
                {t(`synth.modality.${m}`)}
              </Chip>
            ))}
          </div>
        </div>
        <div>
          <div className="mb-1.5 text-xs text-muted-foreground">{t("synth.pathology")}</div>
          <div className="flex flex-wrap gap-2">
            {PATHOLOGIES[modality].map((p) => (
              <Chip key={p} active={pathology === p} onClick={() => setPathology(p)}>
                {t(`synth.path.${p}`)}
              </Chip>
            ))}
          </div>
        </div>
        <label className="grid gap-1 text-xs">
          <span className="flex justify-between text-muted-foreground">
            {t("derm.severity")} <span className="font-mono text-foreground">{t(`level.${severity as 1 | 2 | 3}`)}</span>
          </span>
          <input type="range" min={1} max={3} step={1} value={severity} onChange={(e) => setSeverity(Number(e.target.value))} className="accent-role" />
        </label>
        <label className="grid gap-1 text-xs">
          <span className="flex justify-between text-muted-foreground">
            {t("synth.count")} <span className="font-mono text-foreground">{count}</span>
          </span>
          <input type="range" min={1} max={8} step={1} value={count} onChange={(e) => setCount(Number(e.target.value))} className="accent-role" />
        </label>
        <Button variant="role" size="xl" className="w-full" onClick={() => void generate()} disabled={busy}>
          <Sparkles /> {busy ? t("synth.generating") : t("synth.generate")}
        </Button>
        <p className="flex gap-2 text-xs text-muted-foreground">
          <ShieldCheck className="size-4 shrink-0 text-teal" /> {t("synth.privacy")}
        </p>
      </GlassCard>

      <GlassCard>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold">{t("synth.output", { n: items.length })}</h2>
          {items.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <SimBadge simulated={simulated} />
              <Button variant="glass" size="sm" onClick={coco}>
                <FileJson /> COCO .json
              </Button>
              <Button variant="glass" size="sm" onClick={all}>
                <Download /> {t("synth.downloadAll")}
              </Button>
            </div>
          )}
        </div>
        {items.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">{t("synth.empty")}</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {items.map((it, i) => (
              <motion.div key={it.name + it.image.length} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ ...spring, delay: i * 0.06 }} className="overflow-hidden rounded-xl border border-border">
                <div className="grid grid-cols-2">
                  <img src={it.image} alt={it.name} className="aspect-square w-full" />
                  <img src={it.mask} alt={`${it.name} mask`} className="aspect-square w-full" />
                </div>
                <div className="flex items-center justify-between gap-2 p-2">
                  <span className="truncate font-mono text-[10px] text-muted-foreground">{it.name}</span>
                  <div className="flex shrink-0 gap-1">
                    <Button variant="ghost" size="sm" onClick={() => download(it.image, `${it.name}.png`)}>
                      .png
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => download(it.mask, `${it.name}_mask.png`)}>
                      {t("synth.mask")}
                    </Button>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </GlassCard>
    </div>
  );
}

export function LabSandbox() {
  const { t } = useLanguage();
  return (
    <div>
      <ModuleHeader title={t("lab.title")} subtitle={t("lab.subtitle")} icon={<FlaskConical />} />
      <Tabs defaultValue="micro">
        <TabsList className="mb-4">
          <TabsTrigger value="micro">
            <Microscope className="mr-1.5 size-4" /> {t("lab.tab.micro")}
          </TabsTrigger>
          <TabsTrigger value="synth">
            <Sparkles className="mr-1.5 size-4" /> {t("lab.tab.synth")}
          </TabsTrigger>
        </TabsList>
        <TabsContent value="micro">
          <Microscopy />
        </TabsContent>
        <TabsContent value="synth">
          <SyntheticData />
        </TabsContent>
      </Tabs>
    </div>
  );
}
