import { stadium } from "./stadium";
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { radius } from "./config";
import type { Frame } from "./duel";

function art(n: number, draw: (g: CanvasRenderingContext2D) => void) {
  const el = document.createElement("canvas");
  el.width = el.height = n;
  draw(el.getContext("2d")!);
  const tex = new T.CanvasTexture(el);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}
function paper(scan: boolean) {
  return art(2048, (g) => {
    g.fillStyle = scan ? "#091e3b" : "#d5b380";
    g.fillRect(0, 0, 2048, 2048);
    g.translate(1024, 1024);
    const ink = scan ? "#66c6ff" : "#513a2a";
    function ring(
      r: number,
      width: number,
      color: string,
      dash: number[] = [],
    ) {
      g.beginPath();
      g.arc(0, 0, r, 0, Math.PI * 2);
      g.lineWidth = width;
      g.strokeStyle = color;
      g.setLineDash(dash);
      g.stroke();
      g.setLineDash([]);
    }
    if (!scan) {
      let seed = 32;
      const rnd = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296;
      const px = g.getImageData(0, 0, 2048, 2048);
      for (let i = 0; i < px.data.length; i += 4) {
        let v = (rnd() - 0.5) * 20 + Math.sin((i % 8192) * 0.125) * 2;
        for (let j = 0; j < 3; j++) px.data[i + j] += v;
      }
      g.putImageData(px, 0, 0);
      for (let i = 0; i < 95000; i++) {
        g.fillStyle = rnd() < 0.5 ? "#69321120" : "#fffce633";
        g.fillRect(
          rnd() * 2048 - 1024,
          rnd() * 2048 - 1024,
          1 + rnd() * 8,
          1 + rnd() * 2,
        );
      }
    } else {
      g.fillStyle = "#204971";
      for (let j = -1000; j <= 1000; j += 50) {
        g.fillRect(-1024, j, 2048, 2);
        g.fillRect(j, -1024, 2, 2048);
      }
      for (let i = 100; i < 900; i += 100) ring(i, 2, "#3277a8");
    }
    ring(998, 9, ink);
    ring(948, 58, scan ? "#0c447b" : "#594334");
    ring(902, 8, ink);
    ring(844, 4, ink + "98", [18, 14]);
    ring(938, 5, scan ? "#98f4ff" : "#efcc91");
    for (let i = 0; i < 180; i++) {
      g.fillStyle = scan ? "#98efff" : "#f9dfac";
      g.fillRect(-3, 951, 6, i % 5 === 0 ? 23 : 10);
      g.rotate(Math.PI / 90);
    }
    for (let j = 0; j < 2; j++) {
      const color = j
        ? scan
          ? "#ff5368"
          : "#b43521"
        : scan
          ? "#35f1ff"
          : "#057579";
      g.strokeStyle = color;
      g.fillStyle = color;
      g.lineWidth = 27;
      g.beginPath();
      g.arc(0, 0, 890, Math.PI - 0.53, Math.PI + 0.53);
      g.stroke();
      g.fillRect(-280, -202, 24, 404);
      for (const k of [-1, 1]) {
        g.fillRect(-280, k * 202 - 4, -80, 8);
        g.fillRect(-730, k * 202 - 4, 80, 8);
        g.fillRect(-730, k * 202 - 4, 8, -52 * k);
      }
      for (let i = 0; i < 4; i++) {
        g.beginPath();
        g.moveTo(-778 - i * 20, -44);
        g.lineTo(-755 - i * 20, 0);
        g.lineTo(-778 - i * 20, 44);
        g.lineWidth = 9;
        g.stroke();
      }
      g.rotate(Math.PI);
    }
    g.globalAlpha = 0.72;
    ring(184, 7, ink);
    ring(166, 3, ink);
    ring(199, 12, ink, [3, 10]);
    g.fillStyle = ink;
    for (let k = 0; k < 2; k++) {
      for (let i = 240; i < 810; i += 40) g.fillRect(-2, i, 4, 21);
      g.rotate(Math.PI);
    }
    // Stencilled bot insignia.
    g.beginPath();
    g.roundRect(-110, -58, 220, 136, 27);
    g.moveTo(-76, -16);
    g.rect(-76, -16, 152, 48);
    g.fill("evenodd");
    g.fillRect(-48, -8, 21, 32);
    g.fillRect(27, -8, 21, 32);
    g.fillRect(-6, -96, 12, 40);
    g.fillRect(-23, -111, 46, 23);
    g.globalAlpha = 1;
    for (let k = 0; k < 4; k++) {
      g.rotate(Math.PI / 2);
      g.fillStyle = ink;
      g.fillRect(490, 515, 52, 5);
      g.fillRect(514, 492, 5, 52);
    }
  });
}

function box(
  parent: T.Object3D,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  color: string,
  r = 0.016,
) {
  const mesh = new T.Mesh(
    r ? new RoundedBoxGeometry(w, h, d, 1, r) : new T.BoxGeometry(w, h, d),
    new T.MeshStandardMaterial({ color, roughness: 0.84 }),
  );
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
function drum(
  parent: T.Object3D,
  r: number,
  h: number,
  y: number,
  color: string,
  n = 128,
) {
  const m = new T.Mesh(
    new T.CylinderGeometry(r, r, h, n),
    new T.MeshStandardMaterial({ color }),
  );
  m.position.y = y;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
// Bake rigid trim into vertex colours. Wheels remain separate rotating assemblies.
function bake(group: T.Group) {
  const parts: T.BufferGeometry[] = [];
  for (const obj of [...group.children]) {
    if (
      !(obj instanceof T.Mesh) ||
      !(obj.material instanceof T.MeshStandardMaterial) ||
      obj.material.emissive.getHex()
    )
      continue;
    obj.updateMatrix();
    const geo: T.BufferGeometry = obj.geometry.index
      ? obj.geometry.toNonIndexed()
      : obj.geometry;
    geo.applyMatrix4(obj.matrix);
    const colors = new Float32Array(geo.attributes.position.count * 3);
    for (let k = 0; k < colors.length; k += 3)
      obj.material.color.toArray(colors, k);
    geo.setAttribute("color", new T.BufferAttribute(colors, 3));
    parts.push(geo);
    group.remove(obj);
  }
  const combined = new T.Mesh(
    mergeGeometries(parts),
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.56 }),
  );
  combined.castShadow = combined.receiveShadow = true;
  group.add(combined);
}
function robot(i: number) {
  const root = new T.Group(),
    body = new T.Group(),
    wire = new T.Group();
  root.add(body, wire);
  const ink = "#101729",
    rim = "#384660",
    pearl = "#ecf5fa",
    accent = i ? "#ff3b1e" : "#00bcb9",
    trim = i ? "#ffae20" : "#00ffed",
    coat = i ? "#cd1824" : pearl;
  const wheels: T.Group[] = [];
  // Extruded side profiles in local X/Y. The two sets of fairings share a drivetrain.
  function panel(
    path: number[][],
    z: number,
    thickness: number,
    color: string,
    edge = 0.012,
  ) {
    const poly = new T.Shape(path.map(([x, y]) => new T.Vector2(x, y)));
    const part = new T.Mesh(
      new T.ExtrudeGeometry(poly, {
        depth: thickness,
        bevelThickness: edge,
        bevelSize: edge,
        bevelSegments: 1,
      }),
      new T.MeshStandardMaterial({ color }),
    );
    part.position.z = z - thickness / 2;
    body.add(part);
    return part;
  }
  function light(
    mesh: T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>,
    color: string,
  ) {
    mesh.material.emissive.set(color);
    mesh.material.emissiveIntensity = 1.25;
    mesh.castShadow = false;
    return mesh;
  }
  const lightColor = i ? "#ff5405" : "#00e8ff";
  box(body, 1.42, 0.4, 0.97, 0, -0.023, 0, ink, 0.08);
  panel(
    [
      [-0.73, 0.08],
      [-0.63, 0.33],
      [-0.29, 0.41],
      [0.42, 0.36],
      [0.74, 0.02],
      [0.69, -0.13],
    ],
    0,
    0.85,
    coat,
    0.032,
  );
  box(body, 0.19, 0.31, 1.12, 0.649, -0.145, 0, ink, 0.05).rotation.z = 0.19;
  box(body, 0.06, 0.07, 1.16, 0.745, -0.244, 0, rim);
  for (let j = 0; j < 7; j++)
    box(
      body,
      0.035,
      0.11,
      0.046,
      0.752,
      -0.111,
      (j - 3) * 0.068,
      rim,
      0.008,
    ).rotation.z = 0.22;
  // Floating visor between cheek plates.
  const high = i ? 0.13 : 0;
  panel(
    [
      [-0.52, 0.31],
      [-0.33, 0.655 + high],
      [0.2, 0.69 + high],
      [0.471, 0.56 + high],
      [0.56, 0.316],
      [0.26, 0.2],
    ],
    0,
    0.695,
    ink,
    0.035,
  );
  panel(
    [
      [-0.57, 0.48],
      [-0.31, 0.74 + high],
      [0.21, 0.726 + high],
      [0.415, 0.61 + high],
      [0.12, 0.62 + high],
    ],
    0,
    0.73,
    coat,
    0.025,
  );
  panel(
    [
      [-0.54, 0.499],
      [-0.305, 0.765 + high],
      [0.216, 0.747 + high],
      [0.46, 0.581 + high],
      [0.14, 0.63 + high],
    ],
    0,
    0.16,
    accent,
  );
  for (const s of [-1, 1]) {
    const u = s * 0.174;
    const eye = light(
      box(body, 0.053, 0.089, 0.236, 0.552, 0.456 + high * 0.53, u, "#fffee5"),
      lightColor,
    );
    eye.rotation.set(-s * 0.31, 0, 0.28);
    const cheek = panel(
      [
        [0.245, 0.46],
        [0.501, 0.302],
        [0.62, 0.33],
        [0.514, 0.176],
        [0.16, 0.2],
      ],
      s * 0.34,
      0.123,
      coat,
    );
    cheek.rotation.x = s * 0.09;
    // Segmented shoulder shells with vents.
    panel(
      [
        [-0.75, 0.23],
        [-0.61, 0.47 + high],
        [-0.18, 0.55 + high],
        [0.01, 0.37],
        [0.6, 0.327],
        [0.715, 0.135],
        [-0.65, 0.11],
      ],
      s * 0.513,
      0.256,
      i ? ink : accent,
      0.021,
    );
    panel(
      [
        [-0.7, 0.32],
        [-0.595, 0.48 + high],
        [-0.26, 0.55 + high],
        [0.07, 0.4],
        [0.23, 0.322],
        [-0.44, 0.31],
      ],
      s * 0.54,
      0.25,
      coat,
    );
    for (let j = 0; j < 3; j++) {
      box(
        body,
        0.046,
        0.117,
        0.03,
        -0.5 + j * 0.095,
        0.405 + high * 0.54,
        s * 0.682,
        ink,
        0.006,
      ).rotation.z = -0.45;
    }
    panel(
      [
        [0.108, 0.236],
        [0.235, 0.385],
        [0.538, 0.34],
        [0.708, 0.12],
        [0.365, 0.119],
      ],
      s * 0.525,
      0.29,
      coat,
    );
    light(
      box(body, 0.36, 0.042, 0.045, 0.223, 0.174, s * 0.677, trim),
      lightColor,
    );
    for (let j = 0; j < 2; j++)
      box(
        body,
        0.063,
        0.135,
        0.03,
        0.414 + j * 0.1,
        0.239,
        s * 0.681,
        accent,
        0.004,
      ).rotation.z = 0.41;
    box(
      body,
      0.14,
      0.204,
      0.27,
      0.685,
      -0.05,
      s * 0.418,
      coat,
      0.025,
    ).rotation.z = 0.28;
    light(
      box(body, 0.032, 0.058, 0.186, 0.759, -0.071, s * 0.42, trim),
      lightColor,
    );
    if (!i) {
      // Kiro, two swept ears with a smaller inner panel and three layered fins.
      const ear = [
        [-0.375, 0.562],
        [-0.528, 1.14],
        [-0.354, 1.06],
        [0.015, 0.645],
        [-0.16, 0.5],
      ];
      for (const m of [
        panel(ear, s * 0.165, 0.126, pearl),
        panel(
          [
            [-0.337, 0.667],
            [-0.468, 1.036],
            [-0.078, 0.665],
          ],
          s * 0.24,
          0.014,
          ink,
        ),
        panel(
          [
            [-0.309, 0.71],
            [-0.414, 0.929],
            [-0.174, 0.72],
          ],
          s * 0.254,
          0.014,
          accent,
        ),
      ])
        m.rotation.x = s * 0.235;
      for (let j = 0; j < 3; j++)
        panel(
          [
            [-0.22, 0.55 - j * 0.112],
            [-0.945 + j * 0.058, 0.84 - j * 0.17],
            [-0.678, 0.518 - j * 0.132],
            [-0.391, 0.405 - j * 0.091],
          ],
          s * (0.445 + j * 0.048),
          0.095,
          j === 1 ? accent : pearl,
        );
      const hinge = drum(body, 0.128, 0.068, 0.525, ink, 12);
      hinge.rotation.x = Math.PI / 2;
      hinge.position.set(-0.078, 0.535, s * 0.416);
      const dot = drum(body, 0.083, 0.076, 0.525, accent, 12);
      dot.rotation.x = Math.PI / 2;
      dot.position.set(-0.078, 0.535, s * 0.427);
    } else {
      // Oni, faceted gold horns and a stack of lacquered plates.
      const curve = [
        [0.22, 0.63, 0.31],
        [0.345, 0.81, 0.48],
        [0.36, 1.02, 0.61],
        [0.47, 1.241, 0.588],
      ];
      for (let j = 0; j < 3; j++) {
        const a = new T.Vector3(...curve[j]),
          b = new T.Vector3(...curve[j + 1]);
        a.z *= s;
        b.z *= s;
        const m = new T.Mesh(
          new T.CylinderGeometry(
            [0.106, 0.073, 0.002][j],
            [0.152, 0.115, 0.073][j],
            a.distanceTo(b) + 0.015,
            7,
          ),
          new T.MeshStandardMaterial({
            color: j === 0 ? "#bc6710" : "#ffb521",
          }),
        );
        m.position.lerpVectors(a, b, 0.5);
        m.quaternion.setFromUnitVectors(
          new T.Vector3(0, 1, 0),
          b.sub(a).normalize(),
        );
        body.add(m);
      }
      for (let j = 0; j < 3; j++) {
        const z = s * (0.406 + j * 0.038),
          h = 0.784 - j * 0.122;
        panel(
          [
            [-0.6, h - 0.04],
            [-0.27, h + 0.07],
            [0.05, h],
            [0.12, h - 0.115],
            [-0.47, h - 0.105],
            [-0.68, h - 0.19],
          ],
          z,
          0.087,
          j === 1 ? "#9d1024" : coat,
        );
        for (let k = 0; k < 2; k++)
          box(
            body,
            0.054,
            0.054,
            0.026,
            -0.383 + k * 0.121,
            h - 0.029,
            z + s * 0.065,
            trim,
          );
      }
    }
    for (const x of [-0.396, 0.396]) {
      const wheel = new T.Group();
      wheel.position.set(x, -0.038, s * 0.526);
      body.add(wheel);
      wheels.push(wheel);
      const hub = (r: number, d: number, z: number, c: string) => {
        const m = drum(wheel, r, d, 0, c, 24);
        m.rotation.x = Math.PI / 2;
        m.position.z = s * z;
      };
      hub(0.289, 0.29, 0, "#10101a");
      hub(0.235, 0.03, 0.151, rim);
      hub(0.199, 0.032, 0.171, ink);
      hub(0.143, 0.042, 0.189, accent);
      hub(0.116, 0.04, 0.208, ink);
      hub(0.062, 0.045, 0.216, trim);
      for (let j = 0; j < 20; j++) {
        const a = (j * Math.PI) / 10;
        box(
          wheel,
          0.076,
          0.045,
          0.297,
          0.288 * Math.sin(a),
          0.288 * Math.cos(a),
          0,
          "#252637",
          0.006,
        ).rotation.z = -a;
        if (j % 4 === 0)
          box(
            wheel,
            0.034,
            0.093,
            0.024,
            0.162 * Math.sin(a),
            0.162 * Math.cos(a),
            s * 0.211,
            i ? trim : pearl,
            0.005,
          ).rotation.z = -a;
      }
      const ring = new T.Mesh(
        new T.TorusGeometry(0.207, 0.009, 4, 28),
        new T.MeshBasicMaterial({ color: trim }),
      );
      ring.position.z = s * 0.192;
      wheel.add(ring);
    }
    box(body, 0.14, 0.229, 0.204, -0.693, 0.089, s * 0.321, rim);
    light(
      box(body, 0.046, 0.136, 0.154, -0.767, 0.089, s * 0.321, trim),
      lightColor,
    );
  }
  for (let j = 0; j < 4; j++)
    box(body, 0.06, 0.154, 0.052, -0.743, 0.111, (j - 1.5) * 0.091, ink);
  const label = art(256, (g) => {
    g.font = "italic 900 165px Arial";
    g.fillStyle = i ? "#fff6bd" : "#14213d";
    g.textAlign = "center";
    g.fillText("0" + (i + 1), 128, 185);
  });
  const decal = new T.Mesh(
    new T.PlaneGeometry(0.39, 0.316),
    new T.MeshBasicMaterial({ map: label, transparent: true }),
  );
  decal.rotation.x = -Math.PI / 2;
  decal.rotation.z = i * Math.PI;
  decal.position.set(-0.072, 0.79 + high, 0.01);
  body.add(decal);
  wheels.forEach(bake);
  bake(body);
  const tint = i ? "#ff5264" : "#00f5ff";
  for (const [w, h, d, x, y] of [
    [1.55, 0.7, 1.23, 0, 0],
    [0.92, 0.25, 0.8, -0.065, 0.46],
  ]) {
    const geo = new T.BoxGeometry(w, h, d);
    const m = new T.LineSegments(
      new T.EdgesGeometry(geo),
      new T.LineBasicMaterial({ color: tint }),
    );
    m.position.set(x, y, 0);
    wire.add(m);
    const volume = new T.Mesh(
      geo,
      new T.MeshBasicMaterial({
        color: tint,
        transparent: true,
        opacity: 0.17,
      }),
    );
    volume.position.copy(m.position);
    wire.add(volume);
  }
  const arrow = new T.ArrowHelper(
    new T.Vector3(1, 0, 0),
    new T.Vector3(0, 0.03, 0),
    1.8,
    tint,
    0.24,
    0.22,
  );
  wire.add(arrow);
  const center = new T.Mesh(
    new T.SphereGeometry(0.09),
    new T.MeshBasicMaterial({ color: "#fff" }),
  );
  wire.add(center);
  return { root, body, wire, wheels };
}
export function createScene(canvas: HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
  });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene(),
    cam = new T.OrthographicCamera(-6, 6, 6, -6, 0.1, 100);
  const hemi = new T.HemisphereLight(0xfffaff, 0x7985b1, 1.26);
  scene.add(hemi);
  const sun = new T.DirectionalLight(0xffecd3, 2.06);
  sun.position.set(-5, 10, 4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7 });
  sun.shadow.normalBias = 0.012;
  scene.add(sun);
  const rim = new T.DirectionalLight(0x87cfff, 2.1);
  rim.position.set(2, 4, -5);
  scene.add(rim);
  const arena = new T.Group(),
    deck = new T.Group();
  scene.add(arena, deck);
  const flute = art(256, (g) => {
    g.fillStyle = "#6d4429";
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = "#daab6a";
    g.lineWidth = 10;
    g.beginPath();
    for (let i = 0; i <= 256; i++)
      g.lineTo(i, 128 + 119 * Math.sin((i * Math.PI) / 32));
    g.stroke();
  });
  flute.wrapS = T.RepeatWrapping;
  flute.repeat.x = 49;
  for (let j = 0; j < 3; j++) {
    drum(deck, radius, 0.04, -0.02 - 0.155 * j, "#c78e58");
    drum(
      deck,
      radius - 0.013,
      0.118,
      -0.096 - 0.155 * j,
      "#ffffff",
    ).material.map = flute;
  }
  drum(deck, radius, 0.035, -0.478, "#d69550");
  const top = new T.Mesh(
    new T.CircleGeometry(radius, 160),
    new T.MeshStandardMaterial({ map: paper(false) }),
  );
  top.rotation.x = -Math.PI / 2;
  top.position.y = 0.002;
  top.receiveShadow = true;
  deck.add(top);
  const sim = new T.Mesh(
    top.geometry,
    new T.MeshBasicMaterial({ map: paper(true) }),
  );
  sim.rotation.x = -Math.PI / 2;
  arena.add(sim);
  const bots = [robot(0), robot(1)];
  bots.forEach((b) => scene.add(b.root));
  const shadowTex = art(128, (g) => {
    let a = g.createRadialGradient(64, 64, 15, 64, 64, 65);
    a.addColorStop(0, "#000a");
    a.addColorStop(1, "#0000");
    g.fillStyle = a;
    g.fillRect(0, 0, 128, 128);
  });
  const shadows = bots.map(() => {
    const s = new T.Mesh(
      new T.PlaneGeometry(2.56, 2.08),
      new T.MeshBasicMaterial({
        transparent: true,
        map: shadowTex,
        depthWrite: false,
      }),
    );
    s.rotation.x = -Math.PI / 2;
    scene.add(s);
    return s;
  });
  const line = new T.Line(
    new T.BufferGeometry(),
    new T.LineDashedMaterial({
      color: "#ffde62",
      dashSize: 0.1,
      gapSize: 0.08,
    }),
  );
  arena.add(line);
  const velocity = bots.map(() => {
    let a = new T.ArrowHelper(
      new T.Vector3(1, 0, 0),
      new T.Vector3(),
      1,
      0xffdc62,
    );
    arena.add(a);
    return a;
  });
  const sparks = Array.from({ length: 32 }, (_, i) => {
    const m = new T.Mesh(
      new T.BoxGeometry(0.027, 0.027, 0.35),
      new T.MeshBasicMaterial({ color: i % 2 ? "#ffac20" : "#fff7bb" }),
    );
    scene.add(m);
    return m;
  });
  const flash = new T.PointLight("#ffb736", 0, 4);
  scene.add(flash);
  const fx = stadium(
    deck,
    bots.map((b) => b.root),
  );
  const cine = new T.PerspectiveCamera(38, 1, 0.035, 80);
  let yaw = 0.24,
    pitch = 0.635,
    zoom = 1,
    w = 0,
    h = 0;
  function reset() {
    yaw = 0.24;
    pitch = 0.635;
    zoom = 1;
  }
  function draw(
    frame: Frame,
    scan: boolean,
    impact?: { age: number; f: Frame },
    follow = false,
    portrait = -1,
    arc = 0,
  ) {
    if (canvas.clientWidth !== w || canvas.clientHeight !== h) {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      renderer.setPixelRatio(Math.min(devicePixelRatio, 1.8));
      renderer.setSize(w, h, false);
    }
    const span = Math.max(11.15, ((10.2 * Math.sin(pitch) + 2) * w) / h) / zoom;
    Object.assign(cam, {
      left: -span / 2,
      right: span / 2,
      top: (span * h) / w / 2,
      bottom: (-span * h) / w / 2,
    });
    cam.position.set(
      15 * Math.sin(yaw) * Math.cos(pitch),
      15 * Math.sin(pitch),
      15 * Math.cos(yaw),
    );
    cam.lookAt(0, 0.32, 0);
    cam.updateProjectionMatrix();
    deck.visible = !scan;
    arena.visible = scan;
    const points = frame.bots.map((state, i) => {
      const { root, body, wire, wheels } = bots[i];
      body.visible = !scan;
      wire.visible = scan;
      root.position.copy(state.p);
      root.quaternion.copy(state.q);
      wheels.forEach((obj) => (obj.rotation.z = state.wheel));
      shadows[i].visible = !scan && state.borde > 0;
      shadows[i].position.set(state.p.x, 0.01, state.p.z);
      const dir = new T.Vector3(state.v.x, 0, state.v.z);
      const a = velocity[i];
      a.position.copy(root.position);
      a.position.y += 0.75;
      a.visible = dir.length() > 0.05;
      a.setLength(dir.length() * 0.5, 0.2, 0.14);
      a.setDirection(dir.normalize());
      return root.position;
    });
    if (scan) {
      line.geometry.setFromPoints(points);
      line.computeLineDistances();
    }
    flash.intensity = 0;
    sparks.forEach((m, i) => {
      m.visible = !!impact && !scan;
      if (!impact || scan) return;
      const t = impact.age,
        angle = i * 13.58,
        dist = t * (2 + (i % 6)),
        [a, b] = impact.f.bots;
      m.position.copy(a.p).lerp(b.p, 0.5);
      if (!i) {
        flash.position.copy(m.position);
        flash.position.y += 0.65;
        flash.intensity = 35 * Math.max(0, 1 - t * 5);
      }
      m.position.x += Math.cos(angle) * dist;
      m.position.z += Math.sin(angle) * dist;
      m.position.y += t * (2 + (i % 7)) - 8 * t * t;
      m.lookAt(
        m.position
          .clone()
          .add(new T.Vector3(Math.cos(angle), 1 - 4 * t, Math.sin(angle))),
      );
      m.scale.setScalar(1 - t * 2);
    });
    const cinema = follow && !scan;
    fx(frame, scan, cinema, impact);
    if (cinema) {
      const [a, b] = points,
        t = frame.bots[0].tiempo;
      const hero = portrait >= 0;
      const target = hero ? points[portrait].clone() : a.clone().lerp(b, 0.5);
      target.y = hero ? 0.64 : Math.max(0.15, target.y + 0.22);
      const angle = hero
        ? (portrait ? -1.08 : 1.08) + arc
        : yaw - 0.29 - 1.48 * Math.min(1, t / 3.4) + 0.16 * Math.sin(t * 1.52);
      const elevation = hero
        ? 0.195
        : Math.min(
            1.36,
            Math.max(0.19, pitch - 0.19 + 0.24 * Math.sin(t * 1.38 - 1.32)),
          );
      const d = hero
        ? 3.35
        : Math.max(
            4.26,
            ((a.distanceTo(b) + 3.15) * 1.43) / Math.min(1.7, w / h),
          ) / zoom;
      cine.aspect = w / h;
      cine.position
        .set(
          Math.sin(angle) * Math.cos(elevation),
          Math.sin(elevation),
          Math.cos(angle) * Math.cos(elevation),
        )
        .multiplyScalar(d)
        .add(target);
      if (impact && impact.age < 0.18)
        target.y += Math.sin(impact.age * 141) * 0.05 * (1 - impact.age / 0.18);
      cine.lookAt(target);
      cine.updateProjectionMatrix();
    }
    const camera = cinema ? cine : cam;
    renderer.render(scene, camera);
    return points.map((p) => {
      const v = p.clone();
      v.y += 1.98;
      v.project(camera);
      return { x: ((v.x + 1) * w) / 2, y: ((1 - v.y) * h) / 2 };
    });
  }
  return {
    draw,
    reset,
    orbit: (dx: number, dy: number) => {
      yaw -= dx * 0.008;
      pitch = T.MathUtils.clamp(pitch + dy * 0.005, 0.31, 1.53);
    },
    scale: (v: number) => (zoom = T.MathUtils.clamp(zoom * v, 0.67, 2.2)),
  };
}
