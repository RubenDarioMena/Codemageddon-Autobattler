// Ventanas con pestañas: se anclan a la ventana de código o flotan sobre la arena.
// Una ventana se arrastra por su cabecera; una pestaña, por su nombre. Al soltar,
// la posición decide: sobre otra cabecera se une a ella, sobre el código se ancla,
// sobre la arena flota y se ajusta a los bordes sin tapar los mandos.
import {
  createElement,
  ArrowDownToLine,
  PictureInPicture2,
  Plus,
  Check,
} from "lucide";

export type TabDef = {
  label: string;
  hint: string;
  /** Contenido persistente que se mueve entre ventanas. */
  node?: HTMLElement;
  /** Clase del cuerpo de la ventana. */
  cls?: string;
  /** Huella del contenido: solo se redibuja cuando cambia. */
  key?: () => string;
  draw?: (body: HTMLElement) => void;
  /** Texto breve en la cabecera mientras la pestaña está a la vista. */
  info?: () => string;
};
export type Saved = {
  tabs: string[];
  current: string;
  floating: boolean;
  x?: number;
  y?: number;
  w?: number;
  h?: number;
};
type Win = {
  el: HTMLElement;
  head: HTMLElement;
  strip: HTMLElement;
  body: HTMLElement;
  info: HTMLElement;
  menu: HTMLElement;
  pin: HTMLButtonElement;
  tabs: string[];
  current: string;
  floating: boolean;
  /** La persona le dio tamaño a mano; si no, el alto sigue al contenido. */
  sized: boolean;
  key: string;
};
type Drop =
  | { kind: "tabs"; win: Win; index: number }
  | { kind: "dock"; index: number }
  | { kind: "float"; x: number; y: number }
  | null;

const MOVE = 5,
  SNAP = 22,
  GAP = 12,
  FLOAT_W = 400,
  FLOAT_H = 236;

const el = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  cls = "",
  text = "",
) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text) n.textContent = text;
  return n;
};
const icon = (i: Parameters<typeof createElement>[0]) => {
  const svg = createElement(i);
  svg.classList.add("lucide");
  return svg;
};
const inside = (r: DOMRect, x: number, y: number) =>
  x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
/** Sigue un puntero en toda la ventana: mover el nodo arrastrado no corta el gesto. */
function track(
  e: PointerEvent,
  move: (m: PointerEvent) => void,
  done: (cancelled: boolean) => void,
) {
  const id = e.pointerId;
  const onMove = (m: PointerEvent) => m.pointerId === id && move(m);
  const onUp = (m: PointerEvent) => {
    if (m.pointerId !== id) return;
    stop();
    done(m.type === "pointercancel");
  };
  const onKey = (k: KeyboardEvent) => {
    if (k.key !== "Escape") return;
    stop();
    done(true);
  };
  function stop() {
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", onUp);
    window.removeEventListener("pointercancel", onUp);
    window.removeEventListener("keydown", onKey);
    document.body.classList.remove("dragging");
  }
  window.addEventListener("pointermove", onMove);
  window.addEventListener("pointerup", onUp);
  window.addEventListener("pointercancel", onUp);
  window.addEventListener("keydown", onKey);
}

export function createDock(o: {
  arena: HTMLElement;
  aside: HTMLElement;
  dock: HTMLElement;
  stash: HTMLElement;
  /** Alto reservado al pie de la arena para los mandos y la línea de tiempo. */
  reserve: number;
  /** Mandos de la arena que una ventana flotante no debe tapar. */
  avoid?: () => Element[];
  tabs: Record<string, TabDef>;
  initial: Saved[];
  storage: string;
  onChange?: () => void;
}) {
  const wins: Win[] = [];
  const ids = Object.keys(o.tabs);
  const owner = (id: string) => wins.find((w) => w.tabs.includes(id));
  const ghost = el("div", "dock-ghost");
  ghost.innerHTML = "<span>Soltar para anclar aquí</span>";
  let suppress = false;

  // ---------- Geometría ----------
  function area() {
    const r = o.arena.getBoundingClientRect();
    return { r, w: r.width, h: Math.max(80, r.height - o.reserve) };
  }
  /** Ajusta tamaño y posición dentro de la arena, imantando a los bordes. */
  function fit(x: number, y: number, w: number, h: number, snap = true) {
    const a = area();
    w = Math.min(w, a.w - 2 * GAP);
    h = Math.min(h, a.h - 2 * GAP);
    if (snap) {
      if (x < GAP + SNAP) x = GAP;
      if (y < GAP + SNAP) y = GAP;
      if (x + w > a.w - GAP - SNAP) x = a.w - GAP - w;
      if (y + h > a.h - GAP - SNAP) y = a.h - GAP - h;
    }
    x = Math.max(GAP, Math.min(a.w - GAP - w, x));
    y = Math.max(GAP, Math.min(a.h - GAP - h, y));
    if (snap) ({ x, y } = dodge(x, y, w, h));
    return { x, y, w, h };
  }
  /** Aparta la ventana de los mandos que tapa, con el menor desplazamiento posible. */
  function dodge(x: number, y: number, w: number, h: number) {
    const a = area();
    for (const n of o.avoid?.() ?? []) {
      const r = n.getBoundingClientRect();
      if (!r.width) continue;
      const k = {
        l: r.left - a.r.left - 6,
        t: r.top - a.r.top - 6,
        r: r.right - a.r.left + 6,
        b: r.bottom - a.r.top + 6,
      };
      if (x >= k.r || x + w <= k.l || y >= k.b || y + h <= k.t) continue;
      const options = [
        { x, y: k.b },
        { x: k.l - w, y },
        { x: k.r, y },
      ].filter(
        (p) => p.x >= GAP && p.x + w <= a.w - GAP && p.y + h <= a.h - GAP,
      );
      if (!options.length) continue;
      const best = options.sort(
        (p, q) => Math.hypot(p.x - x, p.y - y) - Math.hypot(q.x - x, q.y - y),
      )[0];
      x = best.x;
      y = best.y;
    }
    return { x, y };
  }
  function setBox(w: Win, b: { x: number; y: number; w: number; h: number }) {
    const a = area();
    Object.assign(w.el.style, {
      left: b.x + "px",
      top: b.y + "px",
      width: b.w + "px",
      height: w.sized ? b.h + "px" : "",
      maxHeight: a.h - 2 * GAP + "px",
    });
    if (!w.sized) {
      const h = w.el.offsetHeight;
      w.el.style.top = fit(b.x, b.y, b.w, h, false).y + "px";
    }
  }
  function freeSpot(width: number, height: number) {
    const a = area();
    const n = wins.filter((w) => w.floating).length;
    return fit(a.w - width - 64 - n * 24, 70 + n * 28, width, height, false);
  }

  // ---------- Construcción ----------
  function make(s: Saved, at = -1) {
    const node = el("section", "win");
    node.setAttribute("aria-label", "Ventana de paneles");
    node.innerHTML =
      '<span class="tor" style="left:6px;top:6px"></span><span class="tor" style="right:6px;top:6px"></span>';
    const head = el("div", "winhead");
    head.title = "Arrastra para mover; suéltala sobre el código para anclarla";
    const grip = el("span", "grip", "⠿");
    grip.setAttribute("aria-hidden", "true");
    const strip = el("div", "ptabs");
    strip.setAttribute("role", "tablist");
    const add = el("button", "e add");
    add.append(icon(Plus));
    add.title = "Añadir pestaña";
    add.setAttribute("aria-label", "Añadir pestaña");
    add.setAttribute("aria-haspopup", "menu");
    const info = el("span", "winfo");
    const pin = el("button", "e pin");
    head.append(grip, strip, add, info, pin);
    const menu = el("div", "addmenu");
    menu.setAttribute("role", "menu");
    menu.hidden = true;
    const body = el("div", "wbody");
    node.append(head, body);
    document.body.append(menu);
    const w: Win = {
      el: node,
      head,
      strip,
      body,
      info,
      menu,
      pin,
      tabs: s.tabs.slice(),
      current: s.current,
      floating: s.floating,
      sized: s.floating && s.h !== undefined,
      key: "",
    };
    if (at < 0) wins.push(w);
    else wins.splice(at, 0, w);
    add.onclick = (e) => {
      e.stopPropagation();
      for (const v of wins) if (v !== w) v.menu.hidden = true;
      menu.hidden = !menu.hidden;
      add.setAttribute("aria-expanded", String(!menu.hidden));
      if (!menu.hidden) {
        drawMenu(w);
        popover(menu, add);
      }
    };
    pin.onclick = () => {
      if (w.floating) dockAt(w, -1);
      else floatAt(w, freeSpot(FLOAT_W, FLOAT_H));
      sync();
    };
    head.addEventListener("pointerdown", (e) => dragWin(w, e));
    node.addEventListener("pointerdown", (e) => {
      raise(w);
      // El asa de tamaño nativa está en la esquina inferior derecha.
      const r = node.getBoundingClientRect();
      if (w.floating && e.clientX > r.right - 18 && e.clientY > r.bottom - 18)
        w.sized = true;
    });
    new ResizeObserver(() => saveSoon()).observe(node);
    if (s.floating) {
      o.arena.append(node);
      node.classList.add("floating");
      const b =
        s.x === undefined
          ? freeSpot(s.w ?? FLOAT_W, s.h ?? FLOAT_H)
          : fit(s.x, s.y ?? 0, s.w ?? FLOAT_W, s.h ?? FLOAT_H, false);
      setBox(w, b);
    } else {
      node.classList.add("docked");
      if (s.h) node.style.height = s.h + "px";
      placeDocked(w, -1);
    }
    return w;
  }
  function placeDocked(w: Win, index: number) {
    const docked = [...o.dock.querySelectorAll<HTMLElement>(":scope > .win")];
    const before = index >= 0 ? docked[index] : undefined;
    if (before && before !== w.el) o.dock.insertBefore(w.el, before);
    else o.dock.append(w.el);
  }
  /** Ancla la ventana; `height` conserva el alto que tenía anclada. */
  function dockAt(w: Win, index: number, height = "") {
    w.floating = false;
    w.el.removeAttribute("style");
    w.el.classList.remove("floating");
    w.el.classList.add("docked");
    if (height) w.el.style.height = height;
    placeDocked(w, index);
  }
  function floatAt(w: Win, b: { x: number; y: number; w: number; h: number }) {
    if (!w.floating) w.sized = false;
    w.floating = true;
    w.el.removeAttribute("style");
    w.el.classList.remove("docked");
    w.el.classList.add("floating");
    o.arena.append(w.el);
    setBox(w, b);
    raise(w);
  }
  function raise(w: Win) {
    if (!w.floating) return;
    for (const v of wins) v.el.style.zIndex = v === w ? "6" : "";
  }

  // ---------- Pestañas ----------
  function drawTabs(w: Win) {
    w.strip.replaceChildren(
      ...w.tabs.map((id) => {
        const wrap = el("span", "ptab");
        const t = el("button", "tab", o.tabs[id].label);
        t.setAttribute("role", "tab");
        t.setAttribute("aria-selected", String(id === w.current));
        t.title = o.tabs[id].hint + " · arrastra para separarla";
        t.onclick = () => {
          if (suppress) return;
          w.current = id;
          sync();
        };
        t.addEventListener("pointerdown", (e) => dragTab(w, id, e));
        const x = el("button", "x", "×");
        x.setAttribute("aria-label", "Cerrar " + o.tabs[id].label);
        x.title = "Cerrar pestaña";
        x.onclick = () => close(id);
        wrap.append(t, x);
        return wrap;
      }),
    );
    const label = w.floating
      ? "Anclar a la ventana de código"
      : "Hacer flotante sobre la arena";
    w.pin.title = label;
    w.pin.setAttribute("aria-label", label);
    w.pin.replaceChildren(
      icon(w.floating ? ArrowDownToLine : PictureInPicture2),
    );
  }
  /** Coloca el menú junto al botón; si no cabe debajo, se abre hacia arriba. */
  function popover(menu: HTMLElement, by: HTMLElement) {
    const b = by.getBoundingClientRect(),
      m = menu.getBoundingClientRect();
    const left = Math.max(8, Math.min(innerWidth - m.width - 8, b.left));
    const below = b.bottom + 4 + m.height <= innerHeight - 8;
    menu.style.left = left + "px";
    menu.style.top =
      (below ? b.bottom + 4 : Math.max(8, b.top - m.height - 4)) + "px";
  }
  function drawMenu(w: Win) {
    const rows = ids.map((id) => {
      const where = owner(id);
      const b = el("button");
      b.setAttribute("role", "menuitem");
      const name = el("span", "", o.tabs[id].label);
      const note = el(
        "small",
        "",
        where === w ? "abierta" : where ? "traer aquí" : o.tabs[id].hint,
      );
      if (where === w) name.prepend(icon(Check));
      b.append(name, note);
      b.onclick = () => {
        open(id, w);
        w.menu.hidden = true;
      };
      return b;
    });
    const missing = ids.filter((id) => !w.tabs.includes(id));
    const all = el("button", "all", "Añadir todas las pestañas");
    all.setAttribute("role", "menuitem");
    all.disabled = !missing.length;
    all.onclick = () => {
      for (const id of missing) move(id, w, slot(id, w));
      w.menu.hidden = true;
      sync();
    };
    w.menu.replaceChildren(...rows, el("hr"), all);
  }
  document.addEventListener("pointerdown", (e) => {
    const t = e.target as Element;
    if (!t.closest(".addmenu, .add"))
      for (const w of wins) w.menu.hidden = true;
  });

  // ---------- Operaciones ----------
  function detach(id: string) {
    const w = owner(id);
    if (!w) return;
    const i = w.tabs.indexOf(id);
    w.tabs.splice(i, 1);
    if (w.current === id) w.current = w.tabs[Math.min(i, w.tabs.length - 1)];
  }
  function move(id: string, to: Win, index: number) {
    const from = owner(id);
    if (from === to) {
      const i = to.tabs.indexOf(id);
      to.tabs.splice(i, 1);
      if (i < index) index--;
    } else detach(id);
    to.tabs.splice(Math.max(0, Math.min(index, to.tabs.length)), 0, id);
    to.current = id;
  }
  /** Abre la pestaña (o la trae) en la ventana dada, o en la primera anclada. */
  function open(id: string, to?: Win) {
    const target =
      to ??
      wins.find((w) => !w.floating) ??
      wins[0] ??
      make({ tabs: [], current: id, floating: false });
    move(id, target, slot(id, target));
    sync();
  }
  /** Lugar natural de una pestaña: el orden del catálogo (Telemetría primero). */
  function slot(id: string, w: Win) {
    const rank = ids.indexOf(id);
    const i = w.tabs.findIndex((t) => t !== id && ids.indexOf(t) > rank);
    return i < 0 ? w.tabs.length : i;
  }
  function close(id: string) {
    detach(id);
    sync();
  }
  function visible(id: string) {
    return owner(id)?.current === id;
  }
  /** Para los atajos de la cabecera: muestra la pestaña o, si ya se ve, la cierra. */
  function toggle(id: string) {
    const w = owner(id);
    if (!w) open(id);
    else if (w.current !== id) {
      w.current = id;
      sync();
    } else close(id);
    return visible(id);
  }

  // ---------- Arrastrar ventanas ----------
  function dragWin(w: Win, e: PointerEvent) {
    const t = e.target as Element;
    if (e.button !== 0 || t.closest("button, .addmenu")) return;
    const head = w.head,
      start = { x: e.clientX, y: e.clientY },
      r0 = w.el.getBoundingClientRect();
    let lifted = false,
      dx = 0,
      dy = 0,
      width = r0.width,
      height = r0.height,
      drop: Drop = null;
    const wasFloating = w.floating,
      dockedH = w.floating ? "" : w.el.style.height,
      home = [...o.dock.querySelectorAll(":scope > .win")].indexOf(w.el);
    e.preventDefault();
    const moveTo = (m: PointerEvent) => {
      if (!lifted) {
        if (Math.hypot(m.clientX - start.x, m.clientY - start.y) < MOVE) return;
        lifted = true;
        if (!w.floating) {
          width = Math.min(FLOAT_W, r0.width);
          w.sized = false;
        }
        document.body.classList.add("dragging");
        dx = Math.min(start.x - r0.left, width - 48);
        dy = start.y - r0.top;
        w.el.classList.add("lifted");
        w.el.style.zIndex = "";
        document.body.append(w.el);
        Object.assign(w.el.style, {
          position: "fixed",
          width: width + "px",
          height: w.sized ? height + "px" : "",
          maxHeight: area().h - 2 * GAP + "px",
        });
        height = w.el.offsetHeight;
      }
      drop = target(m.clientX, m.clientY, w);
      let x = m.clientX - dx,
        y = m.clientY - dy;
      if (drop?.kind === "float") {
        const a = area(),
          b = fit(x - a.r.left, y - a.r.top, width, height);
        x = b.x + a.r.left;
        y = b.y + a.r.top;
        drop = { kind: "float", x: b.x, y: b.y };
      }
      w.el.style.left = x + "px";
      w.el.style.top = y + "px";
      mark(drop, height);
    };
    const end = (cancelled: boolean) => {
      if (!lifted) return;
      w.el.classList.remove("lifted");
      mark(null);
      if (cancelled) {
        if (wasFloating)
          floatAt(
            w,
            fit(
              r0.left - area().r.left,
              r0.top - area().r.top,
              r0.width,
              r0.height,
              false,
            ),
          );
        else dockAt(w, home, dockedH);
      } else if (drop?.kind === "dock") dockAt(w, drop.index, dockedH);
      else if (drop?.kind === "tabs") {
        for (const id of w.tabs.slice()) move(id, drop.win, drop.index++);
        drop.win.current = w.current;
      } else {
        const a = area(),
          r = w.el.getBoundingClientRect(),
          b =
            drop?.kind === "float"
              ? fit(drop.x, drop.y, width, height, false)
              : fit(r.left - a.r.left, r.top - a.r.top, width, height);
        floatAt(w, b);
      }
      sync();
    };
    track(e, moveTo, end);
  }

  // ---------- Arrastrar pestañas ----------
  function dragTab(w: Win, id: string, e: PointerEvent) {
    if (e.button !== 0) return;
    e.stopPropagation();
    const btn = e.currentTarget as HTMLElement,
      start = { x: e.clientX, y: e.clientY };
    let chip: HTMLElement | null = null,
      drop: Drop = null;
    suppress = false;
    const moveTo = (m: PointerEvent) => {
      if (!chip) {
        if (Math.hypot(m.clientX - start.x, m.clientY - start.y) < MOVE) return;
        chip = el("div", "tabghost");
        document.body.classList.add("dragging");
        document.body.append(chip);
        w.el.classList.add("source");
      }
      drop = target(m.clientX, m.clientY, null);
      if (drop?.kind === "float") {
        const a = area();
        drop = {
          kind: "float",
          x: m.clientX - a.r.left - 40,
          y: m.clientY - a.r.top - 14,
        };
      }
      chip.textContent =
        "⠿ " +
        o.tabs[id].label +
        (drop?.kind === "dock"
          ? " · anclar al código"
          : drop?.kind === "float"
            ? " · nueva ventana flotante"
            : drop?.kind === "tabs"
              ? drop.win === w
                ? " · reordenar"
                : " · unir a esta ventana"
              : "");
      chip.style.left = m.clientX + 12 + "px";
      chip.style.top = m.clientY + 10 + "px";
      mark(drop, FLOAT_H, true);
    };
    const end = (cancelled: boolean) => {
      if (!chip) return;
      if (cancelled) drop = null;
      suppress = true;
      setTimeout(() => (suppress = false));
      chip.remove();
      w.el.classList.remove("source");
      mark(null);
      if (drop?.kind === "tabs") move(id, drop.win, drop.index);
      else if (drop?.kind === "dock") {
        detach(id);
        const n = make({ tabs: [id], current: id, floating: false });
        placeDocked(n, drop.index);
      } else if (drop?.kind === "float") {
        detach(id);
        const n = make({
          tabs: [id],
          current: id,
          floating: true,
          x: drop.x,
          y: drop.y,
        });
        sync();
        // Con el contenido ya dentro se conoce su alto: se ajusta junto al punto de soltar.
        setBox(n, fit(drop.x, drop.y, n.el.offsetWidth, n.el.offsetHeight));
        save();
        return;
      }
      sync();
    };
    track(e, moveTo, end);
  }

  // ---------- Destinos al soltar ----------
  function target(x: number, y: number, moving: Win | null): Drop {
    for (const w of wins) {
      if (w === moving) continue;
      if (inside(w.head.getBoundingClientRect(), x, y)) {
        const tabs = [...w.strip.querySelectorAll(".ptab")];
        let index = tabs.findIndex((t) => {
          const r = t.getBoundingClientRect();
          return x < r.left + r.width / 2;
        });
        if (index < 0) index = tabs.length;
        return { kind: "tabs", win: w, index };
      }
    }
    if (inside(o.aside.getBoundingClientRect(), x, y))
      return { kind: "dock", index: dockIndex(y, moving) };
    if (o.arena.offsetParent && inside(o.arena.getBoundingClientRect(), x, y))
      return { kind: "float", x: 0, y: 0 };
    return null;
  }
  function dockIndex(y: number, moving: Win | null) {
    const docked = [
      ...o.dock.querySelectorAll<HTMLElement>(":scope > .win"),
    ].filter((n) => n !== moving?.el);
    const i = docked.findIndex((n) => {
      const r = n.getBoundingClientRect();
      return y < r.top + r.height / 2;
    });
    return i < 0 ? docked.length : i;
  }
  function mark(drop: Drop, height = 0, tab = false) {
    for (const w of wins)
      w.head.classList.toggle(
        "drop-here",
        drop?.kind === "tabs" && drop.win === w,
      );
    o.arena.classList.toggle("drop-float", drop?.kind === "float" && tab);
    if (drop?.kind === "dock") {
      ghost.style.height = Math.min(200, Math.max(110, height)) + "px";
      const docked = [...o.dock.querySelectorAll<HTMLElement>(":scope > .win")];
      const before = docked[drop.index];
      if (before) o.dock.insertBefore(ghost, before);
      else o.dock.append(ghost);
    } else ghost.remove();
  }

  // ---------- Sincronía y memoria ----------
  function sync() {
    for (let i = wins.length - 1; i >= 0; i--)
      if (!wins[i].tabs.length) {
        wins[i].el.remove();
        wins[i].menu.remove();
        wins.splice(i, 1);
      }
    for (const w of wins) {
      if (!w.tabs.includes(w.current)) w.current = w.tabs[0];
      drawTabs(w);
      w.strip
        .querySelector('[aria-selected="true"]')
        ?.scrollIntoView({ block: "nearest", inline: "nearest" });
      const def = o.tabs[w.current];
      w.body.className = "wbody " + (def.cls ?? "");
      w.key = "";
      if (def.node) w.body.replaceChildren(def.node);
      else w.body.replaceChildren();
    }
    for (const id of ids) {
      const n = o.tabs[id].node;
      if (n && !visible(id)) o.stash.append(n);
    }
    refresh();
    save();
    o.onChange?.();
  }
  function refresh() {
    for (const w of wins) {
      const def = o.tabs[w.current];
      w.info.textContent = def.info?.() ?? "";
      if (!def.draw) continue;
      const k = def.key?.() ?? "";
      if (k === w.key && w.body.childNodes.length) continue;
      w.key = k;
      def.draw(w.body);
    }
  }
  function layout(): Saved[] {
    return wins.map((w) => ({
      tabs: w.tabs.slice(),
      current: w.current,
      floating: w.floating,
      ...(w.floating
        ? {
            x: w.el.offsetLeft,
            y: w.el.offsetTop,
            w: w.el.offsetWidth,
            h: w.sized ? w.el.offsetHeight : undefined,
          }
        : { h: w.el.style.height ? w.el.offsetHeight : undefined }),
    }));
  }
  let timer = 0,
    held: Saved[] | null = null;
  function saveSoon() {
    clearTimeout(timer);
    timer = window.setTimeout(save, 300);
  }
  function save() {
    if (held) return;
    try {
      localStorage.setItem(o.storage, JSON.stringify(layout()));
    } catch {}
  }
  function apply(list: Saved[]) {
    for (const w of wins) {
      w.el.remove();
      w.menu.remove();
    }
    wins.length = 0;
    const seen = new Set<string>();
    for (const s of list) {
      const tabs = (s.tabs ?? []).filter(
        (id) => ids.includes(id) && !seen.has(id),
      );
      tabs.forEach((id) => seen.add(id));
      if (tabs.length)
        make({
          ...s,
          tabs,
          current: tabs.includes(s.current) ? s.current : tabs[0],
        });
    }
    sync();
  }
  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(o.storage) ?? "null");
      if (Array.isArray(saved) && saved.length) return apply(saved);
    } catch {}
    apply(o.initial);
  }
  /** Al ocultar la arena, las flotantes se anclan; al volver, recuperan su sitio. */
  function hold(on: boolean) {
    if (on && !held) {
      held = layout();
      for (const w of wins) if (w.floating) dockAt(w, -1);
      sync();
    } else if (!on && held) {
      const back = held;
      held = null;
      apply(back);
    }
  }
  new ResizeObserver(() => {
    if (!o.arena.offsetParent) return;
    for (const w of wins)
      if (w.floating)
        setBox(
          w,
          fit(
            w.el.offsetLeft,
            w.el.offsetTop,
            w.el.offsetWidth,
            w.el.offsetHeight,
            false,
          ),
        );
  }).observe(o.arena);

  load();
  return {
    open,
    close,
    toggle,
    visible,
    refresh,
    hold,
    reset: () => apply(o.initial),
  };
}
