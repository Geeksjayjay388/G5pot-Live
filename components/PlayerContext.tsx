"use client";
import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from "react";
import type { Episode } from "@/lib/types";

interface PlayerState {
  current: Episode | null;
  inlineId: string | null;
  isPlaying: boolean;
  isExpanded: boolean;
  volume: number;
  muted: boolean;
  play: (ep: Episode) => void;
  playInline: (ep: Episode) => void;
  stopInline: () => void;
  togglePlay: () => void;
  setIsPlaying: (v: boolean) => void;
  toggleExpanded: () => void;
  setExpanded: (v: boolean) => void;
  setVolume: (v: number) => void;
  toggleMute: () => void;
  close: () => void;
}

const Ctx = createContext<PlayerState>({
  current: null,
  inlineId: null,
  isPlaying: false,
  isExpanded: false,
  volume: 80,
  muted: false,
  play: () => {},
  playInline: () => {},
  stopInline: () => {},
  togglePlay: () => {},
  setIsPlaying: () => {},
  toggleExpanded: () => {},
  setExpanded: () => {},
  setVolume: () => {},
  toggleMute: () => {},
  close: () => {},
});

export const usePlayer = () => useContext(Ctx);

export function PlayerProvider({ children }: { children: ReactNode }) {
  const [current, setCurrent] = useState<Episode | null>(null);
  const [inlineId, setInlineId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [volume, setVolumeState] = useState(80);
  const [muted, setMuted] = useState(false);

  // Send episode to the persistent floating dock player (stops any inline embed)
  const play = useCallback((ep: Episode) => {
    setInlineId(null);
    setCurrent(ep);
    setIsPlaying(!ep.placeholder);
  }, []);

  // Play video directly inline inside the episode card / featured frame on the page
  const playInline = useCallback((ep: Episode) => {
    setCurrent(null);
    setIsExpanded(false);
    setIsPlaying(false);
    setInlineId(ep.id);
  }, []);

  const stopInline = useCallback(() => {
    setInlineId(null);
  }, []);

  const togglePlay = useCallback(() => {
    setIsPlaying((p) => !p);
  }, []);

  const toggleExpanded = useCallback(() => {
    setIsExpanded((v) => !v);
  }, []);

  const setVolume = useCallback((v: number) => {
    const clamped = Math.max(0, Math.min(100, v));
    setVolumeState(clamped);
    if (clamped > 0) setMuted(false);
  }, []);

  const toggleMute = useCallback(() => {
    setMuted((m) => !m);
  }, []);

  const close = useCallback(() => {
    setCurrent(null);
    setIsPlaying(false);
    setIsExpanded(false);
  }, []);

  return (
    <Ctx.Provider
      value={{
        current,
        inlineId,
        isPlaying,
        isExpanded,
        volume,
        muted,
        play,
        playInline,
        stopInline,
        togglePlay,
        setIsPlaying,
        toggleExpanded,
        setExpanded: setIsExpanded,
        setVolume,
        toggleMute,
        close,
      }}
    >
      {children}
    </Ctx.Provider>
  );
}
