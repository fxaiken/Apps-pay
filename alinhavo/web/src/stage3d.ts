import * as THREE from "three";
import { hitLayer, layerSize, onRepaint } from "./compose";
import { loadGarment, type Side } from "./geometry";
import { garmentById } from "./garments";
import type { Design, Layer } from "./types";
import { GarmentObject, setupScene } from "./viewer";

export type StageEvents = { select: (id: string) => void; move: (id: string, p: Partial<Layer>) => void; commit: () => void; side: (s: Side) => void };
type Hit = { side: Side; x: number; y: number };

/** Palco do editor: a mesma interação em 3D e em plano. */
export class Stage {
  private r: THREE.WebGLRenderer; private scene: THREE.Scene; private cam = new THREE.PerspectiveCamera(26, 1, 0.1, 60); private plan = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 60);
  private pivot = new THREE.Group(); private obj: GarmentObject | null = null; private want = "";
  private yaw = -0.35; private pitch = 0.04; private zoom = 1; private goal: { yaw: number; pitch: number } | null = { yaw: 0, pitch: 0.04 }; private vel = 0;
  private raf = 0; private dirty = true; private dead = false; private ro: ResizeObserver;
  private ptr = new Map<number, { x: number; y: number }>(); private grab: { id: string; dx: number; dy: number; side: Side } | null = null;
  private pinch: { d: number; a: number; scale: number; rot: number; zoom: number } | null = null; private moved = false; private changed = false; private ray = new THREE.Raycaster(); private guide = { x: false, y: false };
  design!: Design; selected = ""; side: Side = "front"; flat = false;

  constructor(private el: HTMLElement, gl: HTMLCanvasElement, private on: StageEvents) {
    this.r = new THREE.WebGLRenderer({ canvas: gl, antialias: true, alpha: true });
    this.r.setPixelRatio(Math.min(2, devicePixelRatio));
    const s = setupScene(this.r); this.scene = s.scene; this.scene.add(this.pivot);
    this.ro = new ResizeObserver(() => this.size()); this.ro.observe(el);
    el.addEventListener("pointerdown", this.down); el.addEventListener("pointermove", this.move); el.addEventListener("pointerup", this.up); el.addEventListener("pointercancel", this.up); el.addEventListener("wheel", this.wheel, { passive: false });
    onRepaint(() => this.touch());
    this.size(); this.raf = requestAnimationFrame(this.tick);
  }
  destroy() {
    this.dead = true; cancelAnimationFrame(this.raf); this.ro.disconnect(); onRepaint(() => {});
    for (const [k, f] of [["pointerdown", this.down], ["pointermove", this.move], ["pointerup", this.up], ["pointercancel", this.up]] as const) this.el.removeEventListener(k, f);
    this.el.removeEventListener("wheel", this.wheel);
    this.obj?.dispose(); this.r.dispose();
  }
  set(d: Design, selected: string, side: Side, flat: boolean) {
    if (this.want !== d.garment) {
      const id = (this.want = d.garment);
      loadGarment(garmentById(id).id).then((built) => {
        // entretanto pode ter sido escolhida outra peça, ou o editor fechado
        if (this.dead || this.want !== id) return;
        if (this.obj) { this.pivot.remove(this.obj.group); this.obj.dispose(); }
        const mem = (navigator as { deviceMemory?: number }).deviceMemory ?? 8;
        this.obj = new GarmentObject(id, built, mem >= 4 ? 2048 : 1024, Math.min(8, this.r.capabilities.getMaxAnisotropy())); this.pivot.add(this.obj.group); this.touch();
      }).catch((e: unknown) => { if (this.want === id) this.want = ""; console.error(e); });
    }
    if (side !== this.side) this.face(side);
    this.design = d; this.selected = selected; this.side = side; this.flat = flat; this.touch();
  }
  face(s: Side) { const base = Math.round(this.yaw / (2 * Math.PI)) * 2 * Math.PI; this.goal = { yaw: s === "front" ? base : base + (this.yaw - base >= 0 ? Math.PI : -Math.PI), pitch: 0.04 }; this.vel = 0; }
  reset() { this.zoom = 1; this.face(this.side); this.touch(); }
  private touch() { this.dirty = true; }
  private size() { const { clientWidth: w, clientHeight: h } = this.el; if (!w || !h) return; this.r.setSize(w, h, false); this.cam.aspect = w / h; this.touch(); }

  private overlay = (c: CanvasRenderingContext2D) => {
    const l = this.design.layers.find((x) => x.id === this.selected), g = garmentById(this.design.garment);
    if (this.guide.x || this.guide.y) { c.strokeStyle = "#2b8cff"; c.lineWidth = 1.6; c.beginPath(); if (this.guide.x) { const x = this.side === "front" ? g.print.x : 500; c.moveTo(x, 0); c.lineTo(x, 1000); } if (this.guide.y) { c.moveTo(0, g.print.y); c.lineTo(1000, g.print.y); } c.stroke(); }
    if (!l || l.hidden) return;
    const { w, h } = layerSize(l), W = w * l.scale + 14, H = h * l.scale + 14;
    c.save(); c.translate(l.x, l.y); c.rotate((l.rot * Math.PI) / 180);
    c.strokeStyle = "#fff"; c.lineWidth = 3.4; c.strokeRect(-W / 2, -H / 2, W, H); c.setLineDash([11, 7]); c.strokeStyle = "#e8431f"; c.lineWidth = 2.6; c.strokeRect(-W / 2, -H / 2, W, H); c.restore();
  };
  /** Altura visível, em unidades do modelo. A barra do topo flutua sobre o palco: a peça ocupa só o espaço abaixo dela. */
  private view(f: { w: number; h: number }) { const H = this.el.clientHeight || 1, bar = Math.min(64, H * 0.16), need = Math.max(f.h * (H / (H - bar)), f.w / this.cam.aspect) * 1.12; return { need, drop: (need * bar) / 2 / H }; }
  private tick = (now: number) => {
    if (this.dead) return;
    this.raf = requestAnimationFrame(this.tick);
    if (this.goal) {
      const e = 0.16; this.yaw += (this.goal.yaw - this.yaw) * e; this.pitch += (this.goal.pitch - this.pitch) * e;
      if (Math.abs(this.goal.yaw - this.yaw) < 0.002) { this.yaw = this.goal.yaw; this.goal = null; } this.dirty = true;
    } else if (Math.abs(this.vel) > 0.0008 && !this.ptr.size) { this.yaw += this.vel; this.vel *= 0.93; this.dirty = true; }
    if (!this.dirty || !this.design || this.obj?.garment !== this.design.garment) return;
    this.dirty = false; void now;
    const key = [this.selected, this.guide.x, this.guide.y].join();
    const { obj } = this, v = this.view(obj.fit);
    obj.paint(this.design, { side: this.side, key, draw: this.overlay });
    this.pivot.position.y = -v.drop;
    if (this.flat) {
      // vista plana: o mesmo modelo, de frente e sem perspetiva
      this.pivot.rotation.set(0, this.side === "front" ? 0 : Math.PI, 0);
      const h = v.need / 2 / this.zoom, w = h * this.cam.aspect;
      Object.assign(this.plan, { left: -w, right: w, top: h, bottom: -h }); this.plan.position.z = 10; this.plan.updateProjectionMatrix();
      this.r.render(this.scene, this.plan); return;
    }
    this.pivot.rotation.set(this.pitch, this.yaw, 0, "XYZ");
    this.cam.position.z = v.need / (2 * Math.tan((this.cam.fov * Math.PI) / 360)) / this.zoom + obj.fit.d; this.cam.updateProjectionMatrix();
    this.r.render(this.scene, this.cam);
  };

  private pick(cx: number, cy: number): Hit | null {
    const b = this.el.getBoundingClientRect(), x = cx - b.left, y = cy - b.top;
    if (!this.obj) return null;
    if (this.flat) {
      const v = this.view(this.obj.fit), k = v.need / this.zoom / b.height, { scale, mid } = this.obj.built;
      return { side: this.side, x: 500 + (x - b.width / 2) * k * scale, y: mid + ((y - b.height / 2) * k - v.drop) * scale + this.obj.group.position.y * scale };
    }
    this.ray.setFromCamera(new THREE.Vector2((x / b.width) * 2 - 1, 1 - (y / b.height) * 2), this.cam);
    const h = this.ray.intersectObjects([this.obj.meshes.front, this.obj.meshes.back], false)[0];
    return h?.uv ? { side: h.object.name as Side, x: h.uv.x * 1000, y: (1 - h.uv.y) * 1000 } : null;
  }
  private sel() { return this.design.layers.find((l) => l.id === this.selected && !l.locked); }
  private down = (e: PointerEvent) => {
    this.el.setPointerCapture(e.pointerId); this.ptr.set(e.pointerId, { x: e.clientX, y: e.clientY }); this.vel = 0;
    if (this.ptr.size === 2) {
      const [a, b] = [...this.ptr.values()], l = this.sel();
      this.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), a: Math.atan2(b.y - a.y, b.x - a.x), scale: l?.scale ?? 1, rot: l?.rot ?? 0, zoom: this.zoom }; this.grab = null; this.moved = true; return;
    }
    this.moved = false; this.goal = null;
    const h = this.pick(e.clientX, e.clientY); if (!h) return;
    const cur = this.sel(), over = hitLayer(this.design.layers, h.side, h.x, h.y);
    // a camada já escolhida tem prioridade, mesmo tapada por outra
    const l = cur && cur.side === h.side && hitLayer([cur], h.side, h.x, h.y) ? cur : over;
    if (l) { if (l.id !== this.selected) this.on.select(l.id); if (h.side !== this.side) this.on.side(h.side); this.goal = null; this.grab = { id: l.id, dx: l.x - h.x, dy: l.y - h.y, side: h.side }; }
  };
  private move = (e: PointerEvent) => {
    const p = this.ptr.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    if (!this.moved && Math.hypot(dx, dy) < 5) return;
    this.moved = true; this.ptr.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.pinch && this.ptr.size === 2) {
      const [a, b] = [...this.ptr.values()], k = Math.hypot(a.x - b.x, a.y - b.y) / this.pinch.d, l = this.sel();
      if (l) { let rot = this.pinch.rot + ((Math.atan2(b.y - a.y, b.x - a.x) - this.pinch.a) * 180) / Math.PI; rot = ((rot + 540) % 360) - 180; if (Math.abs(rot) < 4) rot = 0; this.changed = true; this.on.move(l.id, { scale: Math.min(6, Math.max(0.08, this.pinch.scale * k)), rot: Math.round(rot) }); }
      else { this.zoom = Math.min(4, Math.max(0.7, this.pinch.zoom * k)); this.touch(); }
      return;
    }
    if (this.grab) {
      const h = this.pick(e.clientX, e.clientY); if (!h || h.side !== this.grab.side) return;
      const g = garmentById(this.design.garment), cx = this.side === "front" ? g.print.x : 500; let x = h.x + this.grab.dx, y = h.y + this.grab.dy;
      this.guide = { x: Math.abs(x - cx) < 7, y: Math.abs(y - g.print.y) < 7 }; if (this.guide.x) x = cx; if (this.guide.y) y = g.print.y;
      this.changed = true; this.on.move(this.grab.id, { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 }); return;
    }
    if (!this.flat && this.ptr.size === 1) { this.vel = dx * 0.0075; this.yaw += this.vel; this.pitch = Math.min(0.9, Math.max(-0.9, this.pitch + dy * 0.005)); this.touch(); }
  };
  private up = (e: PointerEvent) => {
    if (!this.ptr.delete(e.pointerId)) return;
    if (this.ptr.size < 2) this.pinch = null;
    if (this.ptr.size) return;
    if (!this.moved && !this.grab) this.on.select("");
    if (!this.grab && this.moved && !this.flat) { const s: Side = Math.cos(this.yaw) >= 0 ? "front" : "back"; if (s !== this.side) { this.side = s; this.on.side(s); } }
    this.grab = null; this.guide = { x: false, y: false }; this.touch();
    if (this.changed) { this.changed = false; this.on.commit(); }
  };
  private wheel = (e: WheelEvent) => { e.preventDefault(); this.zoom = Math.min(4, Math.max(0.7, this.zoom * (e.deltaY > 0 ? 0.92 : 1.08))); this.touch(); };
}
