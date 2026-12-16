import { seed, texture } from "./mesh";
import { paint, racers } from "./setup";

// Each decal is read top to bottom in canvas space. Leave room around the
// edges for the smaller mip levels, where adjacent faces would bleed together.
export type Rect = [number, number, number, number];
export const decals: Record<string, Rect> = {
  tail: [0, 0, 512, 448],
  nose: [512, 0, 512, 448],
  flank: [0, 448, 608, 288],
  deck: [608, 448, 416, 288],
};
export const accent = [
  "#ed3d18",
  "#ffc528",
  "#ff6600",
  "#ff5189",
  "#096e8c",
  "#f76320",
];
const numbers = ["07", "14", "28", "63", "81", "99"];
const ink = "#101419",
  white = "#fffdf3";
type Canvas = CanvasRenderingContext2D;
function stripes(g: Canvas, color: string, ...points: number[]) {
  g.fillStyle = color;
  g.beginPath();
  for (let j = 0; j < points.length; j += 2) g.lineTo(points[j], points[j + 1]);
  g.fill();
}
function lettering(
  g: Canvas,
  str: string,
  x: number,
  y: number,
  size: number,
  width: number,
  fill: string,
  outline = 0,
) {
  g.save();
  g.translate(x, y);
  g.transform(1, 0, -0.16, 1, 0, 0);
  g.font = "900 " + size + 'px "Arial", sans-serif';
  g.textAlign = "center";
  g.lineJoin = "round";
  g.lineWidth = outline;
  g.strokeStyle = ink;
  if (outline) g.strokeText(str, 0, 0, width);
  g.fillStyle = fill;
  g.fillText(str, 0, 0, width);
  g.restore();
}
function rivet(g: Canvas, x: number, y: number) {
  for (const [dy, r, color] of [
    [1, 6, "#26272caa"],
    [0, 4.5, "#e2e5e1"],
    [1, 3.8, "#8a8b88"],
    [0.5, 1.8, "#2d3032"],
  ] as const) {
    g.fillStyle = color;
    g.beginPath();
    g.arc(x, y + dy, r, 0, Math.PI * 2);
    g.fill();
  }
}
function wear(
  g: Canvas,
  w: number,
  h: number,
  random: () => number,
  dirt: boolean,
) {
  // Brush lines across the rolled aluminium, scrapes through the vinyl.
  for (let n = 0; n < 900; n++) {
    g.fillStyle = n % 2 ? "#ffffff11" : "#15141212";
    g.fillRect(
      random() * w - 60,
      random() * h,
      random() * 140 + 12,
      random() * 1.1,
    );
  }
  for (let n = 0; n < 120; n++) {
    const x = random() * w,
      y = random() * h,
      d = random() * 26;
    stripes(
      g,
      n % 3 ? "#fffdfa55" : "#28272277",
      x,
      y,
      x + d,
      y - d * 0.45,
      x + 2,
      y + 1.4,
    );
  }
  // Flecks grow into clumps along the leading edges and around wheel wells.
  const mud = dirt
    ? ["#492e1c99", "#6e4424bb", "#ad815477", "#31252277"]
    : ["#33373444", "#1d202135"];
  for (let n = 0; n < (dirt ? 1400 : 300); n++) {
    const x = random() * w,
      y = (1 - random() ** 2) * h;
    const r =
      (0.45 + random() ** 5 * (dirt ? 5 : 2)) *
      (0.5 + (y / h) * 0.48 + Math.abs(x / w - 0.5));
    g.fillStyle = mud[n % mud.length];
    g.beginPath();
    g.ellipse(x, y, r * 0.75, r * 1.28, 0.52, 0, Math.PI * 2);
    g.fill();
    if (r > 2)
      for (let k = 0; k < 5; k++)
        g.fillRect(
          x + (random() - 0.5) * r * 3,
          y + (random() - 0.5) * r * 4,
          r * 0.42,
          r * 0.56,
        );
  }
}

export function livery(i: number, dirt: boolean) {
  const random = seed(113 + i * 619),
    color = paint[i],
    trim = accent[i];
  return texture(1024, 736, (g) => {
    for (const [face, [x, y, w, h]] of Object.entries(decals)) {
      g.save();
      g.translate(x, y);
      g.beginPath();
      g.rect(0, 0, w, h);
      g.clip();
      const grad = g.createLinearGradient(0, 0, w, h * 0.16);
      for (const [t, c] of [
        [0, "#858681"],
        [0.24, "#dadbd5"],
        [0.5, "#acb1ae"],
        [0.84, "#e2e3dd"],
        [1, "#9a9e9f"],
      ] as const)
        grad.addColorStop(t, c);
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);
      if (face === "deck") {
        g.fillStyle = color;
        g.fillRect(50, 0, w - 100, h);
        for (const off of [18, w - 48]) {
          g.fillStyle = ink;
          g.fillRect(off, 0, 30, h);
          g.fillStyle = trim;
          g.fillRect(off + 9, 0, 8, h);
        }
        const shade = g.createRadialGradient(
          w / 2,
          h / 2,
          66,
          w / 2,
          h / 2,
          155,
        );
        shade.addColorStop(0, "#080807df");
        shade.addColorStop(1, "#08080700");
        g.fillStyle = shade;
        g.fillRect(0, 0, w, h);
      } else if (face === "flank") {
        g.save();
        if (i % 2) {
          g.translate(w, 0);
          g.scale(-1, 1);
        }
        stripes(g, color, -10, 0, 430, 0, 240, h, 0, h);
        stripes(g, ink, 228, h, 420, 0, 480, 0, 295, h);
        stripes(g, trim, 307, h, 490, 0, 512, 0, 334, h);
        stripes(g, ink, 0, 210, 185, 160, 139, h, 0, h);
        stripes(g, trim, 0, 188, 180, 151, 0, 168);
        g.restore();
        const center = i % 2 ? 355 : 244;
        stripes(
          g,
          ink,
          center - 95,
          22,
          center + 133,
          22,
          center + 91,
          260,
          center - 139,
          260,
        );
        lettering(g, numbers[i], center, 216, 226, 190, white);
        lettering(
          g,
          racers[i].toUpperCase(),
          i % 2 ? 132 : 469,
          185,
          54,
          146,
          ink,
        );
        lettering(g, "AUTOCROSS", i % 2 ? 130 : 469, 214, 19, 133, ink);
        lettering(g, "K9", i % 2 ? 524 : 76, 118, 62, 76, white, 6);
      } else {
        const rear = face === "tail";
        // Each team carries a distinct stripe pattern across both inclines.
        g.save();
        if (!rear) {
          g.translate(0, h);
          g.scale(1, -1);
        }
        if (i === 0 || i === 4) {
          for (const s of [-1, 1]) {
            g.save();
            if (s < 0) {
              g.translate(w, 0);
              g.scale(-1, 1);
            }
            stripes(g, color, 0, 0, 184, 0, 72, 350, 0, 410);
            stripes(g, ink, 0, 0, 117, 0, 0, 232);
            stripes(g, trim, 0, 275, 118, 28, 0, 359);
            stripes(g, ink, 0, 424, 119, 264, 47, 427, 0, 438);
            g.restore();
          }
          stripes(g, color, 104, 0, 408, 0, 366, 88, 146, 88);
          if (i === 4) {
            stripes(g, color, 0, 348, w, 298, w, h, 0, h);
            stripes(g, ink, 0, 348, w, 298, w, 330, 0, 380);
          }
        } else if (i === 1 || i === 5) {
          stripes(g, color, -20, -20, w, 0, 480, 248, 0, h);
          stripes(g, ink, 0, 73, w, 322, w, 440, 0, 158);
          stripes(g, trim, 0, 177, w, 433, w, 465, 0, 207);
          stripes(g, ink, 0, 335, 191, h, 0, h);
          if (i === 5)
            for (let n = 0; n < 4; n++) {
              const a = 275 + n * 43;
              stripes(g, white, a, 0, a + 23, 0, a - 48, 113, a - 87, 129);
            }
        } else {
          stripes(g, color, 0, 0, w, 0, w, h * 0.6, 256, h - 35, 0, h * 0.6);
          for (const n of [0, 1, 2]) {
            const y = 68 + n * 66;
            stripes(
              g,
              [ink, trim, ink][n],
              0,
              y,
              256,
              y + 130,
              w,
              y,
              w,
              y + 40,
              256,
              y + 190,
              0,
              y + 40,
            );
          }
          if (i === 3) stripes(g, ink, 0, 0, 82, 0, 400, h, 277, h);
        }
        g.restore();
        const cx = 256 + [0, -41, 0, 0, 0, 26][i],
          cy = rear ? 209 : 235;
        g.save();
        g.translate(cx, cy);
        stripes(g, white, -134, -119, 167, -119, 132, 121, -171, 121);
        stripes(g, ink, -127, -113, 159, -113, 126, 115, -163, 115);
        lettering(g, numbers[i], -4, 86, 250, 252, white);
        g.restore();
        lettering(
          g,
          racers[i].toUpperCase(),
          256,
          rear ? 384 : 95,
          54,
          201,
          white,
          10,
        );
        lettering(g, "K9  //  RX", 256, rear ? 65 : 402, 28, 145, ink);
      }
      g.lineWidth = 5;
      g.strokeStyle = "#0b0f11aa";
      g.strokeRect(3, 3, w - 6, h - 6);
      g.strokeStyle = "#ffffff59";
      g.lineWidth = 2;
      g.strokeRect(7, 7, w - 14, h - 14);
      for (let q = 0; q < 4; q++)
        for (const y of [19, h - 19]) rivet(g, 19 + (q * (w - 38)) / 3, y);
      for (const x of [19, w - 19]) rivet(g, x, h / 2);
      wear(g, w, h, random, dirt);
      g.restore();
    }
  });
}

// Shared wheel atlas. Sidewall text follows the rim, the second half wraps
// the chunky tread. The white swatch leaves the colour of the alloy intact.
export function rubber(dirt: boolean) {
  const random = seed(8801);
  return texture(1024, 512, (g) => {
    g.fillStyle = "#222222";
    g.fillRect(0, 0, 1024, 512);
    g.save();
    g.translate(256, 256);
    for (const r of [117, 128, 139, 184, 192, 198, 204, 213, 220, 228, 234]) {
      g.lineWidth = 3;
      g.strokeStyle = "#101013";
      g.beginPath();
      g.arc(0, 0, r, 0, Math.PI * 2);
      g.stroke();
      g.lineWidth = 1.5;
      g.strokeStyle = "#6d6a61";
      g.beginPath();
      g.arc(0, 0, r + 2, 0, Math.PI * 2);
      g.stroke();
    }
    for (let n = 0; n < 2; n++) {
      const title = "K9  TERRA";
      for (let j = 0; j < title.length; j++) {
        g.save();
        g.rotate((j - 4) * 0.157);
        lettering(g, title[j], 0, -149, 41, 26, "#ece5cf");
        g.restore();
      }
      g.rotate(Math.PI / 2);
      lettering(g, "RX  •  4x4", 0, -151, 18, 96, "#9f9d92");
      g.rotate(Math.PI / 2);
    }
    g.restore();
    for (let n = 0; n < 35000; n++) {
      const x = random() * 1024,
        y = random() * 512;
      g.fillStyle = dirt
        ? ["#9e765242", "#b586532e", "#08070970", "#0909094f"][n % 4]
        : n % 2
          ? "#a59f9012"
          : "#10101150";
      g.fillRect(x, y, random() ** 4 * 8 + 1, random() * 3 + 1);
    }
    if (dirt)
      for (let n = 0; n < 2200; n++) {
        const x = random() * 1024,
          y = random() * 512;
        g.fillStyle = n % 3 ? "#845a367f" : "#a783566f";
        const r = random() ** 5 * 11 + 0.6;
        g.beginPath();
        g.ellipse(x, y, r * 0.8, r, 0, 0, Math.PI * 2);
        g.fill();
      }
    g.fillStyle = "white";
    g.fillRect(918, 409, 106, 103);
  });
}
