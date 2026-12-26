"use client";
import { useEffect, useRef, useState } from "react";
import { RotateCw, ZoomIn } from "lucide-react";
import { Sheet } from "../ui/Sheet";
import { Button } from "../ui/Button";
import { uploadPhoto } from "@/lib/client/api";
import { useToast } from "../ui/Toast";

const W = 300, H = 400; // on-screen crop frame (3:4)
const OUT_W = 900, OUT_H = 1200;

/**
 * Crop / zoom / rotate a photo to the 3:4 frame used across the app.
 * Drag to reposition. Saves a new JPEG upload and returns its URL.
 */
export function PhotoEditor({ src, open, onClose, onSaved }: { src: string; open: boolean; onClose: () => void; onSaved: (url: string) => void }) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [rot, setRot] = useState(0);
  const [off, setOff] = useState({ x: 0, y: 0 });
  const [saving, setSaving] = useState(false);
  const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const toast = useToast();

  useEffect(() => {
    if (!open) return;
    const i = new Image();
    i.onload = () => setImg(i);
    i.onerror = () => toast("Couldn't load that photo", "error");
    i.src = src;
    setZoom(1);
    setRot(0);
    setOff({ x: 0, y: 0 });
  }, [src, open, toast]);

  const rotated = rot % 180 !== 0;
  const rw = img ? (rotated ? img.naturalHeight : img.naturalWidth) : 1;
  const rh = img ? (rotated ? img.naturalWidth : img.naturalHeight) : 1;
  const scale = Math.max(W / rw, H / rh) * zoom;
  const clampOff = (o: { x: number; y: number }) => {
    const mx = Math.max(0, (rw * scale - W) / 2), my = Math.max(0, (rh * scale - H) / 2);
    return { x: Math.max(-mx, Math.min(mx, o.x)), y: Math.max(-my, Math.min(my, o.y)) };
  };
  const o = clampOff(off);

  const save = async () => {
    if (!img) return;
    setSaving(true);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = OUT_W;
      canvas.height = OUT_H;
      const ctx = canvas.getContext("2d")!;
      const k = OUT_W / W;
      ctx.fillStyle = "#ece8df";
      ctx.fillRect(0, 0, OUT_W, OUT_H);
      ctx.translate(OUT_W / 2 + o.x * k, OUT_H / 2 + o.y * k);
      ctx.rotate((rot * Math.PI) / 180);
      ctx.scale(scale * k, scale * k);
      ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
      const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.9));
      if (!blob) throw new Error("Could not export the edited photo");
      onSaved(await uploadPhoto(blob, "edited.jpg"));
      onClose();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Saving failed", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet open={open} onClose={onClose} title="Edit photo" size="sm" footer={
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        <Button variant="primary" onClick={save} loading={saving} disabled={!img}>Save photo</Button>
      </div>
    }>
      <div
        className="relative mx-auto touch-none overflow-hidden rounded-2xl bg-tile select-none"
        style={{ width: W, height: H, maxWidth: "100%", cursor: "grab" }}
        onPointerDown={(e) => {
          (e.target as HTMLElement).setPointerCapture(e.pointerId);
          drag.current = { x: e.clientX, y: e.clientY, ox: o.x, oy: o.y };
        }}
        onPointerMove={(e) => {
          if (!drag.current) return;
          setOff(clampOff({ x: drag.current.ox + e.clientX - drag.current.x, y: drag.current.oy + e.clientY - drag.current.y }));
        }}
        onPointerUp={() => (drag.current = null)}
      >
        {img && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={src}
            alt=""
            draggable={false}
            className="pointer-events-none absolute top-1/2 left-1/2 max-w-none"
            style={{ width: img.naturalWidth, height: img.naturalHeight, transform: `translate(-50%, -50%) translate(${o.x}px, ${o.y}px) rotate(${rot}deg) scale(${scale})` }}
          />
        )}
        <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3 opacity-30">
          {Array.from({ length: 9 }).map((_, i) => <div key={i} className="border border-white/40" />)}
        </div>
      </div>
      <div className="mt-5 flex items-center gap-3">
        <ZoomIn className="size-4 text-muted" />
        <input type="range" min={1} max={3} step={0.01} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} className="flex-1" aria-label="Zoom" />
        <Button variant="outline" size="sm" onClick={() => { setRot((r) => (r + 90) % 360); setOff({ x: 0, y: 0 }); }}>
          <RotateCw className="size-4" /> Rotate
        </Button>
      </div>
      <p className="mt-3 text-center text-xs text-muted">Drag to reposition. Saved at 3:4.</p>
    </Sheet>
  );
}
