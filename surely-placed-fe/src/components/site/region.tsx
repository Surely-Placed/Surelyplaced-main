"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { regions, type Region, type RegionId } from "@/lib/site";

type RegionCtx = { region: Region; setRegion: (id: RegionId) => void };
const Ctx = createContext<RegionCtx | null>(null);
const KEY = "sp_region";

/** The visitor's region (header switcher + footer). Remembered in localStorage. */
export function RegionProvider({ children }: { children: ReactNode }) {
  const [id, setId] = useState<RegionId>("us");
  useEffect(() => {
    const saved = window.localStorage.getItem(KEY) as RegionId | null;
    if (saved && regions.some((r) => r.id === saved)) setId(saved);
  }, []);
  const setRegion = (next: RegionId) => {
    setId(next);
    try {
      window.localStorage.setItem(KEY, next);
    } catch {}
  };
  const region = regions.find((r) => r.id === id) ?? regions[0];
  return <Ctx.Provider value={{ region, setRegion }}>{children}</Ctx.Provider>;
}

export function useRegion(): RegionCtx {
  const v = useContext(Ctx);
  if (!v) throw new Error("useRegion must be used inside <RegionProvider>");
  return v;
}
