"use client";
import { createContext, useContext, useState, type ReactNode } from "react";
import type { Episode } from "@/lib/types";

interface PlayerState {
  current: Episode | null;
  play: (ep: Episode) => void;
  close: () => void;
}

const Ctx = createContext<PlayerState>({ current: null, play: () => {}, close: () => {} });
export const usePlayer = () => useContext(Ctx);

export function PlayerProvider({ children }: { children: ReactNode }) {
  const [current, setCurrent] = useState<Episode | null>(null);
  return (
    <Ctx.Provider value={{ current, play: setCurrent, close: () => setCurrent(null) }}>
      {children}
    </Ctx.Provider>
  );
}
