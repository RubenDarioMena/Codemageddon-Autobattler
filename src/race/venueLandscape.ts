import * as T from "three";
import soil from "./assets/soil.webp?inline";
import { seed, texture } from "./mesh";
import type { Road } from "./track";
import { Sheet, fade } from "./venueMesh";

// Periodic value noise for the ground detail map. Lower octaves drive
// the relief and vegetation density, in world space.
const random = seed(652);
const field = Float32Array.from({ length: 256 * 256 }, () => random() * 2 - 1);
function noise(x: number, z: number, period = 256) {
  const i = Math.floor(x),
    j = Math.floor(z),
    mask = period - 1;
  const a = fade(x - i),
    b = fade(z - j);
  const u = i & mask,
    v = (i + 1) & mask,
    k = (j & mask) * 256,
    l = ((j + 1) & mask) * 256;
  return (
    ((1 - a) * field[k + u] + a * field[k + v]) * (1 - b) +
    ((1 - a) * field[l + u] + a * field[l + v]) * b
  );
}

function groundMap() {
  const rand = seed(726);
  const map = texture(512, 512, (g) => {
    const data = g.createImageData(512, 512);
    let i = 0;
    for (let z = 0; z < 512; z++)
      for (let x = 0; x < 512; x++) {
        let f = 0;
        for (let n = 4; n <= 128; n *= 2)
          f += noise((x * n) / 512, (z * n) / 512, n);
        const a = 201 + f * 22 + (rand() - 0.5) * 72;
        data.data[i++] = a;
        data.data[i++] = a * 0.99;
        data.data[i++] = a * 0.97;
        data.data[i++] = 255;
      }
    g.putImageData(data, 0, 0);
    for (let j = 0; j < 5500; j++) {
      const x = rand() * 512,
        y = rand() * 512;
      g.fillStyle = "#24191355";
      g.fillRect(x, y, 2, 1 + rand() * 4);
      g.fillStyle = "#fffae05c";
      g.fillRect(x + 1, y, 1, 2);
    }
  });
  map.wrapS = map.wrapT = T.RepeatWrapping;
  return map;
}

// Four cutouts per atlas: mature firs, two deciduous canopies, a tussock.
// Lighting and canopy occlusion are baked into the branch strokes.
function foliage() {
  const rand = seed(815);
  return texture(1024, 1024, (g) => {
    function stroke(
      x: number,
      y: number,
      u: number,
      v: number,
      w: number,
      color: string,
    ) {
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(u, v);
      g.lineWidth = w;
      g.strokeStyle = color;
      g.stroke();
    }
    for (let tile = 0; tile < 4; tile++) {
      g.save();
      g.translate((tile % 2) * 512, Math.floor(tile / 2) * 512);
      g.beginPath();
      g.rect(5, 5, 502, 502);
      g.clip();
      if (tile === 0) {
        stroke(256, 508, 256, 189, 10, "#41332b");
        stroke(256, 286, 256, 12, 4, "#423a31");
        for (let j = 0; j < 620; j++) {
          const y = 425 - rand() * 405,
            angle = rand() * Math.PI * 2;
          const len =
            (10 + 210 * Math.pow(y / 440, 0.85)) * (0.43 + rand() * 0.56);
          const dx = len * Math.cos(angle),
            dy = len * (0.06 + 0.27 * rand() - 0.19 * Math.sin(angle));
          const color = Math.sin(angle) > 0.4 ? "#283326" : "#172421";
          stroke(256, y, 256 + dx, y + dy, 2.4, color);
          for (let i = 0; i < 35; i++) {
            const a = rand(),
              x = 256 + dx * a,
              v = y + dy * a;
            const u = x + (rand() - 0.5) * (8 + len * 0.16),
              w = v + rand() * len * 0.13 - 5;
            stroke(x, v, u, w, 3, color);
            stroke(
              u,
              w,
              u + (rand() - 0.5) * 14,
              w - rand() * 10,
              2,
              rand() > 0.86 ? "#646d44" : "#334530",
            );
          }
        }
      } else if (tile < 3) {
        const shades =
          tile === 1
            ? ["#202821", "#37452b", "#596033", "#868a4b"]
            : ["#282d21", "#4c5228", "#727436", "#b1a24d"];
        stroke(245, 508, 258, 251, 22, "#362e26");
        stroke(250, 508, 263, 271, 5, "#635343");
        const clusters = Array.from({ length: 99 }, () => {
          const theta = rand() * Math.PI * 2,
            r = Math.sqrt(rand());
          return [
            255 + 181 * r * Math.cos(theta),
            214 + 143 * r * Math.sin(theta),
            28 + rand() * 36,
          ];
        });
        for (const [x, y] of clusters)
          stroke(248, 402, x, y, rand() * 5 + 1, "#393226");
        for (const [x, y, w] of clusters.sort((a, b) => b[1] - a[1])) {
          g.fillStyle = shades[0];
          g.beginPath();
          g.arc(x, y, w * 0.74, 0, Math.PI * 2);
          g.fill();
          for (let i = 0; i < 240; i++) {
            const theta = rand() * Math.PI * 2,
              r = w * Math.sqrt(rand()),
              u = r * Math.cos(theta),
              v = r * Math.sin(theta);
            const b = 1.1 + rand() * 1.2 - v / w - y / 500;
            g.fillStyle = shades[Math.max(0, Math.min(3, Math.floor(b)))];
            const sz = rand() * 6 + 2;
            g.fillRect(x + u, y + v, sz, sz * 0.85);
            g.fillRect(x + u - 2, y + v - 3, 2, 2);
          }
        }
      } else {
        for (let i = 0; i < 620; i++) {
          const x = 55 + rand() * 400,
            y = 495 - rand() * 45,
            k = (rand() - 0.5) * 110;
          const h = (26 + rand() ** 1.7 * 325) * Math.sin((x / 512) * Math.PI);
          stroke(
            x,
            y,
            x + k,
            y - h,
            rand() * 3.5 + 0.7,
            ["#282e18", "#555b31", "#909252", "#555123"][i % 4],
          );
          if (h > 190)
            stroke(x + k, y - h, x + k * 1.15, y - h - 27, 4, "#a39a65");
        }
      }
      g.restore();
    }
  });
}

export function landscape(scene: T.Scene, road: Road) {
  const rand = seed(829),
    ground = new Sheet(),
    apron = new Sheet(),
    plants = new Sheet();
  const line = Array.from({ length: Math.ceil(road.length / 3) }, (_, i) =>
    road.at(i * 3),
  );
  function distance(x: number, z: number) {
    let nearest = 1e6;
    for (const p of line) {
      const dx = p.x - x,
        dz = p.z - z;
      nearest = Math.min(nearest, dx * dx + dz * dz);
    }
    return Math.sqrt(nearest);
  }
  function elevation(x: number, z: number, d: number) {
    const m = Math.hypot(x - 45, z - 50);
    const relief =
      34 +
      24 * noise(x / 79, z / 79) +
      11 * noise(x / 37, z / 37) +
      6 * noise(x / 16, z / 16);
    const hills =
      2 +
      3 * noise(x / 22, z / 22) +
      noise(x / 8, z / 8) +
      0.42 * noise(x / 3, z / 3);
    return (
      -1.5 +
      (hills +
        relief * fade((m - 112) / 123) * (1 - 0.49 * fade((-z - 22) / 70))) *
        fade((d - 14) / 18)
    );
  }
  function turf(x: number, z: number, y: number) {
    const shade =
      noise(x / 19, z / 17) * 0.36 + 0.42 + noise(x / 6, z / 5) * 0.32;
    return new T.Color("#535330")
      .lerp(new T.Color("#afa366"), fade(shade))
      .lerp(new T.Color("#414641"), fade((y - 8) / 36));
  }
  const trees = new Sheet(),
    crowns: number[] = [];
  function plant(
    x: number,
    z: number,
    y: number,
    h: number,
    tile: number,
    angle: number,
    billboard = true,
  ) {
    const r = h * (tile === 0 ? 0.31 : tile === 3 ? 1 : 0.52),
      v = tile < 2 ? 0.5 : 0,
      u = (tile % 2) * 0.5;
    const tint = whiteShade(0.64 + rand() * 0.72);
    if (billboard) {
      trees.panel(
        [x - r, y, z],
        [x + r, y, z],
        [x + r, y + h, z],
        [x - r, y + h, z],
        u + 0.003,
        v + 0.003,
        u + 0.497,
        v + 0.497,
        tint,
      );
      for (let i = 0; i < 4; i++) crowns.push(x, y + h / 2, z, h);
      return;
    }
    {
      const dx = Math.cos(angle) * r,
        dz = Math.sin(angle) * r;
      plants.panel(
        [x - dx, y, z - dz],
        [x + dx, y, z + dz],
        [x + dx, y + h, z + dz],
        [x - dx, y + h, z - dz],
        u + 0.003,
        v + 0.003,
        u + 0.497,
        v + 0.497,
        tint,
      );
    }
  }
  function whiteShade(n: number) {
    return new T.Color(n, n, n);
  }

  // The valley floor stays below both sides of the road. A dense skirt
  // follows each jump and interlocks with the coarser off-track mesh.
  function coords(mid: number, span: number) {
    const c: number[] = [];
    for (let a = 0; a <= 385; a += a < span ? 4.3 : a < 190 ? 7.2 : 14) {
      if (a) c.unshift(mid - a);
      c.push(mid + a);
    }
    return c;
  }
  const xs = coords(45, 132),
    zs = coords(50, 92);
  for (let j = 0; j < zs.length; j++)
    for (let i = 0; i < xs.length; i++) {
      const x = xs[i],
        z = zs[j],
        d = distance(x, z),
        y = elevation(x, z, d);
      const k = ground.vertex([x, y, z], x / 11, z / 11, turf(x, z, y)),
        a = k - xs.length;
      if (i && j) ground.indices.push(a - 1, k - 1, k, a - 1, k, a);
      const m = Math.hypot(x - 45, z - 50);
      if (d < 22 || m > 238) continue;
      const density = 0.36 + noise(x / 27, z / 30) * 0.6;
      if (z < -20 && z > -93 && x > -41 && x < 87 && d > 16) continue;
      if (rand() > density) continue;
      const pine = m > 133 || rand() < 0.53;
      ground.colors[k * 3] *= 0.44;
      ground.colors[k * 3 + 1] *= 0.48;
      ground.colors[k * 3 + 2] *= 0.53;
      plant(
        x + rand() * 2 - 1,
        z + rand() * 2 - 1,
        y - (m > 160 ? 3 : 1.3),
        5 + rand() * 8 + (m > 150 ? 2 : 0),
        pine ? 0 : rand() > 0.8 ? 2 : 1,
        0,
      );
    }
  const layers = [8.82, 9.12, 9.55, 10.4, 11.7, 13.2, 15.5, 19, 22];
  const mud = new T.Color("#806952");
  const rows = Math.ceil(road.length / 0.86);
  for (const side of [-1, 1])
    for (let i = 0; i <= rows; i++) {
      const s = (i / rows) * road.length,
        p = road.at(s, side * 9);
      const bay = side > 0 && s > 3 && s < 34;
      const terrace = side < 0 && (s < 32 || s > 524);
      const bank = bay
        ? 0
        : terrace
          ? 0.62 + noise(s / 4, side) * 0.17
          : 0.98 + noise(s / 10, side) * 0.87 + noise(s / 4, side) * 0.24;
      for (let j = 0; j < layers.length; j++) {
        const d = layers[j],
          e = (d - 9) * side;
        const x = p.x - p.v * e,
          z = p.z + p.u * e;
        const ramp = fade((d - 9) / 4.6),
          end = fade((d - 13) / 9);
        const delta = noise(x / 1.3, z / 1.3) * 0.21 + rand() * 0.11 - 0.03;
        const y =
          (p.y +
            [-0.14, 0.01, 0.09, 0.28, 0.31, 0.19, 0.06, 0, 0][j] +
            ramp * bank +
            delta * fade((d - 9) / 1.1)) *
            (1 - end) +
          (elevation(x, z, d) - 0.8) * end;
        const c = mud
          .clone()
          .lerp(turf(x, z, y), fade((d - 10 + noise(x / 3, z / 3) * 2) / 3));
        c.multiplyScalar((0.89 + delta) * (0.8 + 0.2 * ramp));
        if (terrace) c.lerp(new T.Color("#4d592f"), ramp * 0.75);
        const k = apron.vertex(
            [x, y, z],
            x / 5.2,
            z / 5.2,
            c.multiplyScalar(6.75),
          ),
          a = k - layers.length;
        if (i && j) {
          if (side === 1) apron.indices.push(a - 1, a, k, k, k - 1, a - 1);
          else apron.indices.push(a - 1, k - 1, k, k, a, a - 1);
        }
        if (terrace && j >= 3 && j <= 5) {
          for (let k = 0; k < 3; k++)
            plant(
              x + rand() * 0.81 - 0.4,
              z + rand() * 0.7 - 0.35,
              y - 0.08,
              0.24 + rand() * 0.52,
              3,
              Math.atan2(p.v, p.u) + rand() * 1.4 - 0.7,
              false,
            );
        } else if (!bay && (j === 3 || j === 5) && rand() < 0.61)
          plant(
            x,
            z,
            y - 0.12,
            0.31 + rand() * 0.57,
            3,
            Math.atan2(p.v, p.u) + rand() * 0.8 - 0.4,
            false,
          );
        if (
          j === 6 &&
          rand() < 0.092 &&
          (side > 0 ? s > 53 && s < 501 : s > 50 && s < 510) &&
          !(s > 153 && s < 207) &&
          !(s > 348 && s < 391)
        )
          plant(
            x,
            z,
            y - 1,
            rand() < 0.56 ? 3 + rand() * 2 : 6 + rand() * 5,
            rand() < 0.48 ? 0 : 1,
            rand() * Math.PI,
          );
      }
    }
  const map = groundMap();
  ground.finish(scene, map);
  const dirt = new T.TextureLoader().load(soil);
  dirt.wrapS = dirt.wrapT = T.RepeatWrapping;
  dirt.colorSpace = T.SRGBColorSpace;
  apron.finish(scene, dirt);
  const atlas = foliage();
  atlas.anisotropy = 1;
  plants.finish(scene, atlas, false, 0.34);
  const woodland = trees.finish(scene, atlas, false, 0.39);
  woodland.geometry.setAttribute(
    "crown",
    new T.Float32BufferAttribute(crowns, 4),
  );
  // Keep distant tree impostors facing the eye. From the aerial camera
  // shorten their silhouettes and blend to the top of a leafy crown.
  woodland.material.onBeforeCompile = (shader) => {
    const varying = "varying vec3 vCanopy;\n";
    shader.vertexShader =
      varying +
      "attribute vec4 crown;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
      vec3 delta=position-crown.xyz;
      vec3 toEye=normalize(cameraPosition-crown.xyz);
      vec3 tangent=normalize(vec3(toEye.z,.0001,-toEye.x));
      float top=smoothstep(.40,.84,toEye.y);
      vec3 up=normalize(mix(vec3(0.,1.,0.),cross(toEye,tangent),top));
      float h=mix(crown.w*.5,abs(delta.x),top);
      vec3 transformed=crown.xyz+tangent*delta.x+up*(sign(delta.y)*h);
      vCanopy=vec3(vec2(.75,.79)+sign(delta.xy)*vec2(.238,.201),top);
    `,
      );
    shader.fragmentShader =
      varying +
      shader.fragmentShader.replace(
        "#include <map_fragment>",
        `
      vec4 tree=texture2D(map,vMapUv);
      vec4 canopy=texture2D(map,vCanopy.xy);
      diffuseColor*=mix(tree,canopy,vCanopy.z);
    `,
      );
  };
}
