import { useQueryClient } from "@tanstack/react-query";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { claimRole as claimRoleRpc, fetchAccount, type Account } from "@/lib/cloud";
import { usePersistentState } from "./usePersistentState";

export type Role = "doctor" | "patient";
interface DemoSession {
  role: Role;
  id: string;
}

interface AuthRoleValue {
  /** null until signed in. `ready` is false until storage and the account have been read. */
  role: Role | null;
  /** "demo": one-click access saved on this device. "account": real sign-in, data shared between devices. */
  mode: "demo" | "account" | null;
  /** Label shown in the UI: demo ID, or the account's display name. */
  userId: string | null;
  /** Account user id (account mode only). */
  uid: string | null;
  email: string | null;
  doctorId: string | null;
  /** Signed in with an account that has not chosen patient or doctor yet. */
  needsRole: boolean;
  ready: boolean;
  signIn: (role: Role, id?: string) => void; // demo
  switchRole: () => void; // demo
  claimRole: (role: Role, name: string) => Promise<void>;
  refreshAccount: () => Promise<void>;
  signOut: () => Promise<void>;
}

export const DEMO_IDS: Record<Role, string> = { doctor: "DR-2041", patient: "PT-88317" };
const Ctx = createContext<AuthRoleValue | null>(null);

export function AuthRoleProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [demo, setDemo, demoReady] = usePersistentState<DemoSession | null>("mv.session", null);
  const [user, setUser] = useState<{ id: string; email: string | null } | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [account, setAccount] = useState<(Account & { uid: string }) | null>(null);

  // The single auth listener for the app. No backend calls inside the callback.
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "TOKEN_REFRESHED") return;
      const u = session?.user;
      setUser((prev) => (prev?.id === u?.id ? prev : u ? { id: u.id, email: u.email ?? null } : null));
      setAuthReady(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const loadAccount = useCallback(async (uid: string) => {
    try {
      setAccount({ ...(await fetchAccount(uid)), uid });
    } catch {
      setAccount({ role: null, name: "", doctorId: null, uid });
    }
  }, []);
  useEffect(() => {
    if (user) void loadAccount(user.id);
    else setAccount(null);
  }, [user, loadAccount]);

  const accountLoaded = !user || account?.uid === user.id;
  const value = useMemo<AuthRoleValue>(() => {
    const acc = user && account?.uid === user.id ? account : null;
    return {
      role: user ? (acc?.role ?? null) : (demo?.role ?? null),
      mode: user ? "account" : demo ? "demo" : null,
      userId: user ? acc?.name || user.email : (demo?.id ?? null),
      uid: user?.id ?? null,
      email: user?.email ?? null,
      doctorId: acc?.doctorId ?? null,
      needsRole: Boolean(user && acc && !acc.role),
      ready: demoReady && authReady && accountLoaded,
      signIn: (role, id) => setDemo({ role, id: id?.trim() || DEMO_IDS[role] }),
      switchRole: () =>
        setDemo((s) => {
          const role: Role = s?.role === "doctor" ? "patient" : "doctor";
          return { role, id: DEMO_IDS[role] };
        }),
      claimRole: async (role, name) => {
        if (!user) return;
        await claimRoleRpc(role, name);
        await loadAccount(user.id);
      },
      refreshAccount: async () => {
        if (user) await loadAccount(user.id);
      },
      signOut: async () => {
        setDemo(null);
        if (!user) return;
        await queryClient.cancelQueries();
        queryClient.clear();
        await supabase.auth.signOut();
      },
    };
  }, [user, account, demo, demoReady, authReady, accountLoaded, setDemo, loadAccount, queryClient]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuthRole() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAuthRole must be used inside AuthRoleProvider");
  return v;
}
