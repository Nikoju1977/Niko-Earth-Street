import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ChevronsUp, ChevronsDown } from "lucide-react";
import type { Mode } from "@/viewer/Engine";

export default function TouchPad({ onKey, mode }: { onKey: (code: string, down: boolean) => void; mode: Mode }) {
  const latest = useRef(onKey);
  latest.current = onKey;
  const pointers = useRef(new Map<number, string>());
  const [pressed, setPressed] = useState<string[]>([]);
  const release = (id: number) => {
    const code = pointers.current.get(id);
    if (!code) return;
    pointers.current.delete(id);
    if (![...pointers.current.values()].includes(code)) latest.current(code, false);
    setPressed([...new Set(pointers.current.values())]);
  };
  useEffect(() => {
    const clear = () => {
      for (const code of new Set(pointers.current.values())) latest.current(code, false);
      pointers.current.clear();
      setPressed([]);
    };
    const hidden = () => { if (document.hidden) clear(); };
    window.addEventListener("blur", clear);
    document.addEventListener("visibilitychange", hidden);
    clear();
    return () => {
      window.removeEventListener("blur", clear);
      document.removeEventListener("visibilitychange", hidden);
      clear();
    };
  }, [mode]);
  const btn = (code: string, Icon: typeof ArrowUp, id: string, label: string) => (
    <button type="button" data-testid={`touch-${id}`} aria-label={label} aria-pressed={pressed.includes(code)}
      onPointerDown={(e) => {
        e.preventDefault();
        if (pointers.current.has(e.pointerId)) return;
        const wasDown = [...pointers.current.values()].includes(code);
        pointers.current.set(e.pointerId, code);
        try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* leave releases if capture fails */ }
        if (!wasDown) latest.current(code, true);
        setPressed([...new Set(pointers.current.values())]);
      }}
      onPointerUp={(e) => release(e.pointerId)} onPointerCancel={(e) => release(e.pointerId)}
      onLostPointerCapture={(e) => release(e.pointerId)}
      onPointerLeave={(e) => { if (!e.currentTarget.hasPointerCapture(e.pointerId)) release(e.pointerId); }}
      className="flex size-12 items-center justify-center rounded-xl border border-slate-700/60 bg-slate-900/80 text-slate-200 active:bg-cyan-500/30">
      <Icon className="size-5" />
    </button>
  );
  return <div className="pointer-events-auto hidden items-end gap-2 [@media(pointer:coarse)]:flex" data-testid="touch-pad">
    <div className="grid grid-cols-3 gap-1"><span />{btn("KeyW",ArrowUp,"forward","Avancer")}<span />{btn("KeyA",ArrowLeft,"left","Gauche")}{btn("KeyS",ArrowDown,"back","Reculer")}{btn("KeyD",ArrowRight,"right","Droite")}</div>
    {mode === "fly" && <div className="grid gap-1">{btn("Space",ChevronsUp,"up","Monter")}{btn("KeyC",ChevronsDown,"down","Descendre")}</div>}
  </div>;
}
