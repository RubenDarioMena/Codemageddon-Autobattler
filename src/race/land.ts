import * as T from "three";
import { Batch, rotation, seed, texture, type XYZ } from "./mesh";
import type { Road } from "./track";
import { width } from "./track";

function asphalt(dirt: boolean) {
  const rand = seed(275);
  const map = texture(1024, 1024, (g) => {
    g.fillStyle = dirt ? "#c07e48" : "#535763";
    g.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 55000; i++) {
      g.fillStyle = rand() < 0.65 ? "#130d1924" : "#fff5dd24";
      const w = rand() * 3 + 1;
      g.fillRect(rand() * 1024, rand() * 1024, w, w * 1.6);
    }
    for (let i = 0; i < 240; i++) {
      const x = rand() * 1024;
      g.fillStyle = "#1e161d0a";
      g.fillRect(x, 0, rand() * 20, 1024);
    }
    for (const x of [274, 410, 614, 750]) {
      g.fillStyle = "#12091020";
      g.fillRect(x - 18, 0, 36, 1024);
      for (let i = 0; i < 80; i++) {
        g.fillStyle = "#22161d20";
        g.fillRect(x - 18, 13 * i, 36, 5);
      }
    }
    for (const x of [0, 970]) {
      for (let y = 0; y < 8; y++) {
        g.fillStyle = y % 2 ? "#f6e8c6" : dirt ? "#282835" : "#f44229";
        g.fillRect(x, 128 * y, 54, 128);
      }
    }
    g.fillStyle = "#ffc550";
    g.fillRect(64, 0, 6, 1024);
    g.fillRect(954, 0, 6, 1024);
    if (!dirt)
      for (const x of [170, 854])
        for (let i = 0; i < 4; i++) {
          g.fillStyle = "#fffdf293";
          g.fillRect(x, i * 256, 6, 100);
        }
  });
  map.wrapT = T.RepeatWrapping;
  return map;
}
function surface(scene: T.Scene, road: Road) {
  const pos: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  const across = road.dirt ? 12 : 1,
    rows = Math.ceil(road.length / 0.62);
  for (let i = 0; i <= rows; i++) {
    const s = (road.length * i) / rows;
    for (let j = 0; j <= across; j++) {
      const p = road.at(s, (j / across - 0.5) * 2 * width);
      pos.push(p.x, p.y, p.z);
      uv.push(j / across, (i / rows) * Math.round(road.length / 18));
      if (!i || !j) continue;
      const a = i * (across + 1) + j,
        b = a - across - 1;
      indices.push(b - 1, b, a - 1, a - 1, b, a);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setIndex(indices);
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  const mesh = new T.Mesh(
    geo,
    new T.MeshLambertMaterial({ map: asphalt(road.dirt) }),
  );
  scene.add(mesh);
}
function sign(label: string, accent: string) {
  return new T.MeshBasicMaterial({
    side: T.DoubleSide,
    map: texture(1024, 128, (g) => {
      g.fillStyle = "#121829";
      g.fillRect(0, 0, 1024, 128);
      g.font = "italic 1000 86px sans-serif";
      g.textAlign = "center";
      g.fillStyle = "white";
      g.fillText(label, 512, 94, 770);
      g.fillStyle = accent;
      for (const x of [0, 38, 916, 954]) {
        g.beginPath();
        g.moveTo(x, 128);
        g.lineTo(x + 42, 0);
        g.lineTo(x + 70, 0);
        g.lineTo(x + 28, 128);
        g.fill();
      }
    }),
  });
}
export function buildLand(scene: T.Scene, road: Road) {
  const { dirt, at, length } = road,
    rand = seed(123),
    a = new Batch();
  const gold = "#ffad0a",
    white = "#efece5",
    navy = "#21283a",
    red = "#e44029",
    mint = "#49f2c8";
  const haze = dirt ? "#ffcf92" : "#a8d7f2";
  scene.background = new T.Color(haze);
  scene.fog = new T.Fog(haze, 58, 210);
  const sky = new T.Mesh(
    new T.SphereGeometry(440, 32, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: {
        horizon: { value: new T.Color(haze) },
        topColor: { value: new T.Color(dirt ? "#db6755" : "#257ac1") },
      },
      vertexShader: `varying vec3 dir; void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 dir;uniform vec3 horizon,topColor;void main(){
 vec3 d=normalize(dir);float glow=distance(d,normalize(vec3(1.,.22,.34)));
 vec3 col=mix(horizon,topColor,smoothstep(.0,.68,d.y));
 col+=vec3(1.,.75,.34)*(.085/max(.02,glow)+1.-smoothstep(.056,.06,glow));
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
 }`,
    }),
  );
  scene.add(sky);
  scene.add(
    new T.HemisphereLight(
      dirt ? "#fff7ea" : "#fbfeff",
      dirt ? "#eb9877" : "#afabc9",
      1.91,
    ),
  );
  const sun = new T.DirectionalLight(dirt ? "#ffdfac" : "#ffefd1", 2.22);
  sun.position.set(35, 52, -48);
  scene.add(sun);
  surface(scene, road);
  const floor = new T.Mesh(
    new T.PlaneGeometry(850, 850),
    new T.MeshLambertMaterial({ color: dirt ? "#b16742" : "#4d846b" }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.75;
  scene.add(floor);
  function box(s: number, d: number, h: number, size: XYZ, color: string) {
    const p = at(s, d),
      yaw = -Math.atan2(p.v, p.u);
    a.box(
      color,
      [p.x, p.y + h, p.z],
      size,
      yaw,
      Math.atan(road.height(s + 0.5, d) - road.height(s - 0.5, d)),
    );
  }
  const segment = dirt ? 0.82 : 1.65;
  for (let i = 0; i < length; i += segment) {
    for (const dir of [-1, 1]) {
      if (dirt) {
        const p = at(i, dir * 12.6);
        a.box(
          "#b16a41",
          [p.x, p.y - 7, p.z],
          [segment * 1.95, 12.4, 5.8],
          -Math.atan2(p.v, p.u),
        );
      }
      const accent = Math.floor(i / 3) % 2 ? white : dirt ? navy : red;
      box(i, dir * 9.4, 0.02, [segment * 1.65, 0.97, 0.79], accent);
      box(
        i,
        dir * 9.4,
        -5.6,
        [segment * 1.62, 11, 0.85],
        dirt ? "#8d5033" : navy,
      );
      if (!dirt) box(i, dir * 9.42, 0.78, [segment * 1.52, 0.56, 0.7], navy);
    }
  }
  for (let j = 0; j < 24; j++)
    for (let k = 0; k < 3; k++)
      box(
        k * 0.72,
        -8.625 + j * 0.75,
        0.025,
        [0.73, 0.027, 0.76],
        (j + k) % 2 ? white : navy,
      );
  for (let j = 0; j < 6; j++) {
    const s = -14 + Math.floor(j / 2) * 5.7,
      d = j % 2 ? 2.35 : -2.35;
    box(s + 2, d, 0.022, [0.18, 0.03, 3.94], white);
    for (const dir of [-1, 1])
      box(s + 1.35, d + dir * 1.91, 0.022, [1.4, 0.03, 0.15], white);
  }
  for (let i = 6; i < 32; i += 0.5) {
    box(i, 4, 0.03, [0.53, 0.035, 0.18], mint);
    if (i % 3 === 0) box(i, 6.1, 0.04, [0.3, 0.045, 3.8], mint);
  }
  const banner = sign(dirt ? "DUST   /   02" : "APEX   /   01", gold);
  const ad = sign("CODEMAGEDDON", mint),
    pit = sign("+  BOXES  +", mint);
  for (const s of [0, length * 0.53]) {
    const p = at(s),
      yaw = -Math.atan2(p.v, p.u);
    for (const dir of [-1, 1]) {
      box(s, dir * 9.7, 3.55, [0.87, 8.4, 0.9], navy);
      box(s - 0.48, dir * 9.7, 4, [0.18, 6, 0.27], gold);
    }
    box(s, 0, 7.55, [0.72, 2.23, 20], navy);
    const m = new T.Mesh(new T.PlaneGeometry(19, 2.2), banner);
    m.position.set(p.x - p.u * 0.4, p.y + 7.55, p.z - p.v * 0.4);
    m.rotation.y = yaw - Math.PI / 2;
    scene.add(m);
    for (let i = -2; i <= 2; i++)
      box(s, i * 1.1, 6.04, [0.55, 0.52, 0.55], mint);
  }
  const rock = new T.DodecahedronGeometry(1),
    cone = new T.CylinderGeometry(0.62, 1, 1, 8);
  for (const dir of [-1, 1]) {
    for (let s = 0; s < length; s += 5.5) {
      const p = at(s, dir * 10.4),
        yaw = -Math.atan2(p.v, p.u);
      if (s % 11 === 0) {
        a.box(navy, [p.x, (p.y + 3) * 0.5, p.z], [0.14, p.y + 5, 0.14]);
        box(s, dir * 10.4, 3.25, [0.12, 1.8, 1.06], s % 22 === 0 ? gold : red);
      }
      if (s % 44 === 0 || (s === 16.5 && dir === 1)) {
        a.box(navy, [p.x, p.y * 0.5, p.z], [0.18, p.y + 3, 0.18]);
        const m = new T.Mesh(
          new T.PlaneGeometry(9, 1.36),
          s === 16.5 ? pit : ad,
        );
        m.position.set(p.x, p.y + 1.65, p.z);
        m.rotation.y = yaw + (dir === 1 ? Math.PI : 0);
        scene.add(m);
      }
      const dist = dir * (14 + rand() * 7),
        q = at(s, dist);
      if (dirt) {
        const scale = 1 + rand() * 3;
        a.add(
          rock,
          rand() < 0.5 ? "#a85b43" : "#de8a54",
          [q.x, q.y * 0.35 - 1, q.z],
          [scale, scale * 1.14 + q.y * 0.62, scale],
          rotation(s),
        );
        if (rand() < 0.37) {
          const x = q.x + 4,
            z = q.z,
            h = q.y + 2;
          a.tube("#387057", [x, -1, z], [x, h + 1.5, z], 0.25);
          a.tube("#387057", [x - 0.78, h, z], [x + 0.76, h, z], 0.18);
          for (const k of [-1, 1])
            a.tube(
              "#387057",
              [x + 0.76 * k, h, z],
              [x + 0.76 * k, h + 0.54 + rand(), z],
              0.18,
            );
        }
      } else if (s < 70 || s > length - 35 || (dir === -1 && s % 11 === 0)) {
        for (let j = 0; j < 6; j++) {
          box(
            s,
            dir * (14 + j * 1.6),
            j * 0.72,
            [5.75, 1.55, 1.65],
            j % 2 ? "#495976" : "#667592",
          );
          for (let l = 0; l < 9; l++)
            box(
              s + l * 0.58 - 2.6,
              dir * (14 + j * 1.6),
              j * 0.72 + 1,
              [0.36, 0.68, 0.42],
              [gold, red, white, mint, navy][Math.floor(rand() * 5)],
            );
        }
      }
    }
  }
  for (let i = 0; i < 92; i++) {
    const t = i * 0.067,
      r = 135 + rand() * 55,
      x = 44 + r * Math.cos(t),
      z = 45 + r * Math.sin(t),
      h = 14 + rand() * 48,
      w = 10 + rand() * 16;
    if (dirt) {
      for (let k = 0; k < 3; k++)
        a.add(
          cone,
          ["#b2583a", "#d77944", "#ae513e"][k],
          [x, h * (0.19 + k * 0.29), z],
          [w * (1 - k * 0.17), h * 0.48, w * (1 - k * 0.17)],
          rotation(t),
        );
    } else {
      a.box("#51617d", [x, h / 2 - 3, z], [w * 0.7, h, w * 0.7]);
      for (let k = 1; k < h - 4; k += 3)
        a.box("#96bdd4", [x, k, z], [w * 0.72, 0.72, w * 0.72]);
    }
  }
  scene.add(a.finish());
}
