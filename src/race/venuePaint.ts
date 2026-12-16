import * as T from "three";
import { seed, texture } from "./mesh";

function grime(g: CanvasRenderingContext2D, w: number, h: number, n: number) {
  const rand = seed(382);
  for (let i = 0; i < n; i++) {
    const dark = rand() < 0.65;
    g.fillStyle = dark ? "#20171132" : "#ffebcc35";
    g.fillRect(rand() * w, rand() * h, 1 + rand() ** 3 * 5, 1 + rand() * 1.8);
  }
}

export const panelCount = 9;
export function sponsors() {
  const dark = "#15181c",
    red = "#da240f",
    amber = "#ffc20a",
    light = "#f5f3e5";
  const map = texture(1024, 128 * panelCount, (g) => {
    function rect(c: string, x: number, y: number, w: number, h: number) {
      g.fillStyle = c;
      g.fillRect(x, y, w, h);
    }
    function label(
      t: string,
      x: number,
      y: number,
      w: number,
      size: number,
      c: string,
    ) {
      g.save();
      g.translate(x, y);
      g.transform(1, 0, -0.22, 1, 0, 0);
      g.font = "900 " + size + "px Arial,sans-serif";
      g.scale(w / g.measureText(t).width, 1);
      g.fillStyle = c;
      g.fillText(t, 0, 0);
      g.restore();
    }
    function slashes(x: number, c: string) {
      g.save();
      g.transform(1, 0, -0.28, 1, x, 0);
      for (let j = 0; j < 3; j++) rect(c, j * 37, 0, 12 + j * 5, 128);
      g.restore();
    }
    for (let i = 0; i < panelCount; i++) {
      g.save();
      g.translate(0, 128 * i);
      g.beginPath();
      g.rect(0, 0, 1024, 128);
      g.clip();
      rect(
        [dark, red, amber, dark, light, dark, red, amber, "#24272a"][i],
        0,
        0,
        1024,
        128,
      );
      if (i === 0) {
        for (let j = 0; j < 5; j++)
          for (let k = 0; k < 5; k++)
            if ((j + k) % 2 === 0)
              for (const x of [0, 896])
                rect(light, x + j * 25.6, k * 25.6, 26, 26);
        slashes(170, red);
        slashes(787, red);
        label("CARRERA", 294, 98, 260, 96, light);
        label("CAOS", 571, 98, 168, 96, amber);
      }
      if (i === 1) {
        slashes(53, light);
        slashes(918, light);
        label("VÉRTICE", 186, 106, 626, 103, light);
        rect(light, 190, 114, 636, 4);
      }
      if (i === 2) {
        slashes(56, dark);
        slashes(907, dark);
        label("TORQ", 180, 106, 410, 118, dark);
        rect(dark, 625, 24, 216, 80);
        label("RACING", 636, 85, 178, 56, amber);
      }
      if (i === 3)
        for (let x = 4; x < 1024; x += 128) {
          g.fillStyle = amber;
          g.beginPath();
          g.moveTo(x, 0);
          g.lineTo(x + 66, 0);
          g.lineTo(x + 117, 64);
          g.lineTo(x + 66, 128);
          g.lineTo(x, 128);
          g.lineTo(x + 51, 64);
          g.fill();
        }
      if (i === 4) {
        label("SIERRA", 153, 100, 454, 106, dark);
        label("RX", 646, 100, 212, 106, red);
        slashes(40, red);
        slashes(905, red);
      }
      if (i === 5) {
        label("BOXES", 298, 106, 417, 116, light);
        for (const a of [45, 763])
          for (let j = 0; j < 3; j++) {
            const x = a + j * 74;
            g.fillStyle = amber;
            g.beginPath();
            g.moveTo(x, 22);
            g.lineTo(x + 39, 22);
            g.lineTo(x + 88, 65);
            g.lineTo(x + 39, 106);
            g.lineTo(x, 106);
            g.lineTo(x + 49, 65);
            g.fill();
          }
      }
      if (i === 6)
        for (let j = 0; j < 32; j++)
          for (let k = 0; k < 4; k++)
            rect((j + k) % 2 ? light : dark, j * 32, k * 32, 32, 32);
      if (i === 7)
        for (let j = 0; j < 10; j++) {
          g.save();
          g.transform(1, 0, -0.42, 1, j * 128, 0);
          rect(dark, 0, 0, 62, 128);
          g.restore();
        }
      if (i === 8) {
        slashes(38, "#8d3428");
        slashes(919, "#8d3428");
        for (let x = 127; x < 903; x += 8) rect("#959a9a23", x, 6, 2, 108);
        label("AUTOCROSS", 303, 93, 340, 88, "#aaa9a5");
        label("RX", 662, 93, 67, 88, "#bd4834");
        for (let x = 200; x < 900; x += 93) rect("#dcdedb7a", x, 10, 2, 5);
      }
      const soil = g.createLinearGradient(0, 36, 0, 128);
      soil.addColorStop(0, "#35220d00");
      soil.addColorStop(1, "#26170866");
      g.fillStyle = soil;
      g.fillRect(0, 0, 1024, 128);
      rect("#00000083", 0, 123, 1024, 5);
      rect("#ffffff8c", 0, 0, 1024, 4);
      for (const x of [8, 1016])
        for (const y of [10, 118]) {
          rect("#272321", x - 3, y - 3, 6, 6);
          rect("#bab6ad", x - 2, y - 2, 4, 2);
        }
      g.restore();
    }
    grime(g, 1024, 128 * panelCount, 27000);
  });
  return map;
}

export function concrete() {
  return texture(512, 128, (g) => {
    const rand = seed(782);
    const shade = g.createLinearGradient(0, 0, 0, 128);
    shade.addColorStop(0, "#e0ddd0");
    shade.addColorStop(0.1, "#aba9a2");
    shade.addColorStop(0.55, "#959185");
    shade.addColorStop(0.84, "#6b594a");
    shade.addColorStop(1, "#322a24");
    g.fillStyle = shade;
    g.fillRect(0, 0, 512, 128);
    for (let i = 0; i < 320; i++) {
      g.fillStyle = rand() < 0.4 ? "#ffffff0a" : "#24160913";
      g.fillRect(rand() * 512, rand() * 40 - 20, rand() * 15, rand() * 150);
    }
    for (let i = 0; i < 3700; i++) {
      g.fillStyle = "#422f2096";
      g.fillRect(
        rand() * 512,
        128 - rand() ** 4 * 80,
        1 + rand() * 2,
        1 + rand() * 4,
      );
    }
    grime(g, 512, 128, 7700);
    for (const x of [0, 50, 462, 509]) {
      g.fillStyle = "#3b3731";
      if (x === 0 || x === 509) g.fillRect(x, 0, 3, 128);
      else
        for (const y of [20, 79]) {
          g.fillRect(x - 3, y - 3, 6, 6);
          g.fillStyle = "#e6dbcc";
          g.fillRect(x - 3, y + 3, 6, 2);
          g.fillStyle = "#433b31";
        }
    }
  });
}

export function linkFence() {
  const map = texture(128, 128, (g) => {
    g.strokeStyle = "#383c3d";
    g.lineWidth = 1.85;
    g.beginPath();
    for (let i = -4; i < 8; i++) {
      g.moveTo(i * 32, 0);
      g.lineTo(i * 32 + 96, 128);
      g.moveTo(i * 32, 0);
      g.lineTo(i * 32 - 96, 128);
    }
    g.stroke();
  });
  map.wrapS = map.wrapT = T.RepeatWrapping;
  return map;
}

export function crowd() {
  return texture(2048, 512, (g) => {
    const rand = seed(186);
    const clothes = [
      "#253144",
      "#8d1911",
      "#26231f",
      "#ca6a19",
      "#15191f",
      "#dad4c5",
      "#9d9c91",
      "#234180",
      "#e8b132",
      "#266053",
      "#af1b13",
      "#333639",
    ];
    const people = ["#cd8b62", "#885239", "#dfa37d", "#de9770", "#ad7552"];
    const choose = (a: string[]) => a[Math.floor(rand() * a.length)];
    g.lineCap = "round";
    function oval(x: number, y: number, w: number, h: number, c: string) {
      g.fillStyle = c;
      g.beginPath();
      g.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
      g.fill();
    }
    function limb(
      x: number,
      y: number,
      u: number,
      v: number,
      r: number,
      c: string,
    ) {
      g.strokeStyle = c;
      g.lineWidth = r;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(u, v);
      g.stroke();
    }
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 46; i++) {
        if (rand() < 0.035) continue;
        const shirt = choose(clothes),
          skin = choose(people);
        g.save();
        g.translate(21 + i * 44 + rand() * 5, 128 * j + 124);
        g.scale(0.95 + rand() * 0.2, 0.84 + rand() * 0.28);
        g.rotate((rand() - 0.5) * 0.17);
        const jump = rand() < 0.19;
        for (const dir of [-1, 1]) {
          const x = dir * (16 + rand() * 11),
            y = jump ? -87 - rand() * 12 : -16;
          limb(dir * 12, -49, x, y, 9, skin);
          limb(dir * 12, -49, (x + dir * 12) * 0.5, (y - 49) * 0.5, 12, shirt);
          oval(x, y, 4.7, 6, skin);
        }
        oval(0, -23, 17, 34, shirt);
        limb(-11, -12, 11, -12, 18, shirt);
        limb(-12, -6, 12, -6, 8, "#1a1c24");
        limb(-12, -42, -11, -17, 9, "#00000059");
        oval(0, -55, 10, 8, "#15120e90");
        if (rand() < 0.5) limb(-7, -42, 6, -42, 4, "#fff8cfac");
        oval(0, -64, 8.5, 12, skin);
        oval(-4, -65, 5.4, 10, "#27100561");
        oval(-0.5, -73, 9.1, 5.6, rand() < 0.2 ? "#aa8054" : "#201c19");
        if (rand() < 0.52) {
          const hat = choose(clothes);
          oval(-0.5, -74, 10, 6, hat);
          limb(-9, -70, 12, -70, 3, hat);
        }
        if (rand() < 0.42) limb(-5, -65, 6, -65, 4, "#282427");
        g.restore();
      }
    g.globalCompositeOperation = "copy";
    g.filter = "blur(2.15px) saturate(42%) brightness(62%)";
    g.drawImage(g.canvas, 0, 0);
  });
}

export function wornPaint() {
  const map = texture(512, 512, (g) => {
    const rand = seed(18);
    g.fillStyle = "#f5f2dd";
    g.fillRect(0, 0, 512, 512);
    grime(g, 512, 512, 6000);
    for (let i = 0; i < 15000; i++) {
      g.clearRect(rand() * 512, rand() * 512, rand() * 6, 1 + rand() * 5);
    }
    for (let i = 0; i < 56; i++) {
      const x = rand() * 512;
      g.fillStyle = "#21161349";
      g.fillRect(x, 0, rand() * 11, 512);
    }
  });
  map.wrapS = map.wrapT = T.RepeatWrapping;
  return map;
}
