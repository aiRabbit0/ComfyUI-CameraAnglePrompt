import { app } from "../../scripts/app.js";
import { drawCameraScene, hitHandle, pickValue } from "./camera_view.js";

app.registerExtension({
  name: "CameraAnglePrompt.Viewer",
  async beforeRegisterNodeDef(nodeType, nodeData) {
    if (nodeData.name !== "CameraAnglePrompt") return;

    const onNodeCreated = nodeType.prototype.onNodeCreated;
    nodeType.prototype.onNodeCreated = function () {
      const result = onNodeCreated ? onNodeCreated.apply(this, arguments) : undefined;
      const node = this;
      const W = (name) => node.widgets.find((w) => w.name === name);

      const wrap = document.createElement("div");
      wrap.style.cssText = "width:100%;height:100%;min-height:200px;position:relative;";
      const canvas = document.createElement("canvas");
      canvas.style.cssText = "width:100%;height:100%;display:block;border-radius:6px;touch-action:none;";
      wrap.appendChild(canvas);

      node.addDOMWidget("viewer", "camera_viewer", wrap, {
        serialize: false,
        hideOnZoom: false,
        getMinHeight: () => 200,
      });

      let last = "", active = null, hover = null, free = null;
      const state = () => ({ rotate: W("rotate").value, vertical: W("vertical").value, zoom: W("zoom").value });
      const dims = () => [Math.max(50, wrap.clientWidth), Math.max(50, wrap.clientHeight)];
      const redraw = () => {
        const dpr = window.devicePixelRatio || 1;
        const [w, h] = dims();
        const cw = Math.round(w * dpr), ch = Math.round(h * dpr);
        if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
        const ctx = canvas.getContext("2d");
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const st = state();
        drawCameraScene(ctx, w, h, { ...st, active, hover });
        last = JSON.stringify(st);
      };
      new ResizeObserver(redraw).observe(wrap);

      // Redibuja cuando cambian los valores desde fuera (sliders, carga de workflow, etc.)
      const prevFg = node.onDrawForeground;
      node.onDrawForeground = function () {
        if (prevFg) prevFg.apply(this, arguments);
        if (JSON.stringify(state()) !== last) redraw();
      };

      const setVal = (name, v) => {
        const w = W(name);
        if (w.value === v) return;
        w.value = v;
        if (w.callback) w.callback(v);
        node.setDirtyCanvas(true, true);
      };
      const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
      // Posicion del mouse en px del canvas (corrige el zoom del grafo, que escala el DOM)
      const mouse = (e) => {
        const r = canvas.getBoundingClientRect();
        const [w, h] = dims();
        return [(e.clientX - r.left) * (w / r.width), (e.clientY - r.top) * (h / r.height)];
      };

      canvas.addEventListener("pointerdown", (e) => {
        const [mx, my] = mouse(e), [w, h] = dims();
        e.stopPropagation();
        canvas.setPointerCapture(e.pointerId);
        active = hitHandle(w, h, state(), mx, my, 16);
        if (!active) free = { x: e.clientX, y: e.clientY };
        canvas.style.cursor = "grabbing";
        redraw();
      });
      canvas.addEventListener("pointermove", (e) => {
        const [mx, my] = mouse(e), [w, h] = dims();
        if (active) {
          const v = pickValue(active, w, h, state(), mx, my);
          if (v != null) setVal(active, v);
          redraw();
        } else if (free) {
          const dx = e.clientX - free.x, dy = e.clientY - free.y;
          free = { x: e.clientX, y: e.clientY };
          setVal("rotate", Math.round((((W("rotate").value + dx * 0.6) % 360) + 360) % 360));
          setVal("vertical", Math.round(clamp(W("vertical").value - dy * 0.4, -90, 90)));
          redraw();
        } else {
          const hv = hitHandle(w, h, state(), mx, my, 16);
          if (hv !== hover) { hover = hv; canvas.style.cursor = hv ? "grab" : "default"; redraw(); }
        }
      });
      const end = (e) => {
        active = null; free = null;
        canvas.style.cursor = hover ? "grab" : "default";
        try { canvas.releasePointerCapture(e.pointerId); } catch (_) {}
        redraw();
      };
      canvas.addEventListener("pointerup", end);
      canvas.addEventListener("pointercancel", end);
      canvas.addEventListener("pointerleave", () => { if (!active && !free && hover) { hover = null; redraw(); } });
      canvas.addEventListener("wheel", (e) => {
        e.preventDefault();
        e.stopPropagation();
        setVal("zoom", clamp(Math.round((W("zoom").value + (e.deltaY < 0 ? 0.5 : -0.5)) * 2) / 2, 0, 10));
        redraw();
      }, { passive: false });

      node.setSize([Math.max(node.size[0], 380), Math.max(node.size[1], 470)]);
      setTimeout(redraw, 0);
      return result;
    };
  },
});
