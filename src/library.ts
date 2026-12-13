import type { Editor } from "../vendor/editor/index.js";
import type { Lang } from "./config";
import { pilots } from "./config";
import { createElement, Library } from "lucide";
export type Fn = { slot: number; name: string; body: string; owner: number };
export function slots(list: Fn[], robot: number) {
  const shared = list.filter((f) => f.owner === -1);
  const layout = Array<Fn | undefined>(shared.length >= 2 ? 6 : 5).fill(
    undefined,
  );
  for (const fn of [
    ...shared,
    ...list.filter((f) => f.owner === robot).sort((a, b) => a.slot - b.slot),
  ]) {
    let at = fn.slot;
    while (layout[at]) at++;
    if (at >= layout.length || (fn.owner === -1 && fn.slot !== at))
      throw Error(
        "No hay sitio para desplazar la última función. Libera otra posición primero.",
      );
    layout[at] = fn;
  }
  return layout;
}
export function library(editor: Editor, active: () => number) {
  const get = (id: string) => document.getElementById(id) as HTMLInputElement;
  const bar = get("shortcuts"),
    modal = document.querySelector<HTMLDialogElement>("#library")!;
  const select = document.querySelector<HTMLSelectElement>("#slot")!;
  const choose = document.querySelector<HTMLSelectElement>("#choose")!;
  choose.onchange = () => edit(Number(choose.value));
  const key = "sumo.v2.library";
  const data: Record<Lang, Fn[]> = { js: [], python: [] };
  for (const lang of ["js", "python"] as const) {
    const suffix = lang === "js" ? ";" : "";
    data[lang] = ["finta", "buscar", "volver"].map((name, slot) => ({
      name,
      slot,
      body:
        ["mover(-1, -1)", "mover(1, angulo * 1.5)", "mover(0.5, centro)"][
          slot
        ] + suffix,
      owner: slot ? -1 : 0,
    }));
  }
  try {
    const saved = localStorage.getItem(key);
    if (saved) Object.assign(data, JSON.parse(saved));
  } catch {}
  const lang = () => editor.documento().lenguaje as Lang;
  const current = () => slots(data[lang()], active());
  let editing: Fn | undefined;
  function edit(slot: number) {
    const items = current();
    editing = items[slot];
    choose.replaceChildren(
      ...items.map(
        (fn, i) =>
          new Option("F" + (i + 1) + "  " + (fn?.name || "＋"), String(i)),
      ),
    );
    choose.value = String(slot);
    select.replaceChildren(
      ...items.map((_, i) => new Option("F" + (i + 1), String(i))),
    );
    select.value = String(slot);
    get("fnName").value = editing?.name || "";
    get("fnBody").value = editing?.body || "";
    get("language").textContent = lang() === "js" ? "JAVASCRIPT" : "PYTHON";
    get("scope").children[0].textContent = pilots[active()].name;
    get("scope").value = editing?.owner === -1 ? "global" : "local";
    get("deleteFn").hidden = !editing;
    get("warning").textContent = "";
    if (!modal.open) modal.showModal();
  }
  function update(remove = false) {
    const arr = data[lang()].filter((f) => f !== editing);
    const slot = Number(select.value);
    if (!remove) {
      const name = get("fnName").value,
        body = get("fnBody").value.trim();
      const owner = get("scope").value === "global" ? -1 : active();
      if (
        !body ||
        arr.some(
          (f) =>
            f.name === name &&
            (f.owner === owner || owner === -1 || f.owner === -1),
        )
      )
        return (get("warning").textContent =
          "Revisa el cuerpo y usa un nombre único.");
      if (owner !== -1 && arr.some((f) => f.owner === -1 && f.slot === slot))
        return (get("warning").textContent =
          "Una función global reserva esta posición.");
      arr.unshift({ name, body, slot, owner });
    }
    try {
      slots(arr, 0);
      slots(arr, 1);
      localStorage.setItem(key, JSON.stringify({ ...data, [lang()]: arr }));
    } catch (e) {
      get("warning").textContent = String(e);
      return;
    }
    data[lang()] = arr;
    modal.close();
    refresh();
  }
  get("saveFn").onsubmit = (e) => {
    e.preventDefault();
    update();
  };
  get("deleteFn").onclick = () => update(true);
  get("exitLibrary").onclick = () => modal.close();
  function use(i: number) {
    const fn = current()[i];
    if (!fn) return edit(i);
    const { name, body } = fn,
      py = lang() === "python";
    const exists = new RegExp("(?:function|def)\\s+" + name + "\\s*\\(").test(
      editor.documento().texto,
    );
    const def =
      (py ? "def " : "function ") +
      name +
      "()" +
      (py ? ":" : " {") +
      "\n  " +
      body.replaceAll("\n", "\n  ") +
      (py ? "" : "\n}") +
      "\n\n";
    const before = editor.codigo.value.slice(0, editor.codigo.selectionStart);
    const separator =
      before.trim() &&
      !before.endsWith("\n") &&
      before.length === editor.codigo.value.length
        ? "\n"
        : "";
    editor.insertar(separator + name + "()" + (py ? "" : ";"));
    if (!exists) {
      editor.codigo.setSelectionRange(0, 0);
      editor.insertar(def);
    }
  }
  window.addEventListener(
    "keydown",
    (e) => {
      if (
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        e.shiftKey ||
        !/^F[1-6]$/.test(e.key) ||
        document.querySelector("dialog[open]") ||
        !bar.offsetWidth
      )
        return;
      const i = Number(e.key.slice(1)) - 1;
      if (i < current().length) {
        e.preventDefault();
        if (!e.repeat) use(i);
      }
    },
    true,
  );
  function refresh() {
    bar.replaceChildren();
    current().forEach((fn, i) => {
      const b = document.createElement("button"),
        number = document.createElement("b"),
        name = document.createElement("span");
      number.textContent = "F" + (i + 1);
      name.textContent = fn?.name ?? "＋";
      b.title = fn
        ? (fn.owner === -1 ? "Global" : "Local") +
          " · " +
          fn.name +
          "() · Clic derecho para editar"
        : "Guardar función";
      b.append(number, name);
      b.onclick = () => use(i);
      b.oncontextmenu = (e) => {
        e.preventDefault();
        edit(i);
      };
      bar.append(b);
    });
    const menu = document.createElement("button");
    menu.title = "Biblioteca de funciones";
    menu.append(createElement(Library));
    menu.onclick = () => edit(0);
    bar.append(menu);
  }
  refresh();
  return refresh;
}
