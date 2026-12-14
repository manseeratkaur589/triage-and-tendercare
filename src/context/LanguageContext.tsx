import { createContext, useCallback, useContext, useEffect, useMemo, type ReactNode } from "react";
import en from "@/locales/en.json";
import es from "@/locales/es.json";
import hi from "@/locales/hi.json";
import zhTW from "@/locales/zh-TW.json";
import { usePersistentState } from "./usePersistentState";

export type TKey = keyof typeof en & string;
export const LANGUAGES = [
  { code: "en", label: "English", short: "EN" },
  { code: "zh-TW", label: "繁體中文", short: "繁" },
  { code: "hi", label: "हिन्दी", short: "हि" },
  { code: "es", label: "Español", short: "ES" },
] as const;
export type Lang = (typeof LANGUAGES)[number]["code"];

const DICTS: Record<Lang, Partial<Record<TKey, string>>> = { en, "zh-TW": zhTW, hi, es };

export type TFn = (key: TKey, vars?: Record<string, string | number>) => string;
interface LanguageValue {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: TFn;
}
const Ctx = createContext<LanguageValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = usePersistentState<Lang>("mv.lang", "en");
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  const t = useCallback<TFn>(
    (key, vars) => {
      let s = DICTS[lang][key] ?? en[key] ?? key;
      if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
      return s;
    },
    [lang],
  );
  const value = useMemo(() => ({ lang, setLang, t }), [lang, setLang, t]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useLanguage() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useLanguage must be used inside LanguageProvider");
  return v;
}
