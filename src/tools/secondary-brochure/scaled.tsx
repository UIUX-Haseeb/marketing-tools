"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { PAGE } from "./types";

/** A page drawn at its real size and scaled to the box's width. */
export function Scaled({ children, w = PAGE.w, h = PAGE.h, className }: { children: ReactNode; w?: number; h?: number; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [k, setK] = useState(0.25);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setK(el.clientWidth / w));
    ro.observe(el);
    return () => ro.disconnect();
  }, [w]);
  return (
    <div ref={box} className={cn("relative w-full overflow-hidden", className)} style={{ aspectRatio: `${w} / ${h}` }}>
      <div style={{ width: w, height: h, position: "absolute", left: 0, top: 0, transform: `scale(${k})`, transformOrigin: "0 0" }}>{children}</div>
    </div>
  );
}
