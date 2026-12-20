"use client";

import { useEffect, useRef } from "react";
import type { Vec } from "./engine";
import type { Stick } from "./render";

/** Teclado (setas/WASD, Espaço = disfarce) e joystick virtual por toque/rato no canvas. */
export function useControls() {
  const keys = useRef(new Set<string>());
  const stick = useRef<(Stick & { id: number }) | null>(null);
  const disguiseReq = useRef(false);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      keys.current.add(e.key.toLowerCase());
      if (e.key === " ") {
        disguiseReq.current = true;
        e.preventDefault();
      }
    };
    const up = (e: KeyboardEvent) => keys.current.delete(e.key.toLowerCase());
    const clear = () => keys.current.clear();
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", clear);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", clear);
    };
  }, []);

  /** Lê o comando actual; chamar só dentro do ciclo de animação. */
  const readInput = (): Vec => {
    if (stick.current) {
      const s = stick.current;
      return { x: (s.cur.x - s.origin.x) / 50, y: (s.cur.y - s.origin.y) / 50 };
    }
    const k = keys.current;
    return {
      x: (k.has("arrowright") || k.has("d") ? 1 : 0) - (k.has("arrowleft") || k.has("a") ? 1 : 0),
      y: (k.has("arrowdown") || k.has("s") ? 1 : 0) - (k.has("arrowup") || k.has("w") ? 1 : 0),
    };
  };

  /** Devolve true uma vez por cada pedido de disfarce. */
  const takeDisguise = () => {
    const r = disguiseReq.current;
    disguiseReq.current = false;
    return r;
  };

  const requestDisguise = () => {
    disguiseReq.current = true;
  };

  const canvasHandlers = {
    onPointerDown: (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      const p = { x: e.clientX, y: e.clientY };
      stick.current = { origin: p, cur: p, id: e.pointerId };
    },
    onPointerMove: (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (stick.current?.id === e.pointerId) stick.current.cur = { x: e.clientX, y: e.clientY };
    },
    onPointerUp: (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (stick.current?.id === e.pointerId) stick.current = null;
    },
    onPointerCancel: (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (stick.current?.id === e.pointerId) stick.current = null;
    },
  };

  return { readInput, takeDisguise, requestDisguise, stick, canvasHandlers };
}
