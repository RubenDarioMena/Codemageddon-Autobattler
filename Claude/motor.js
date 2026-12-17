/* Codemageddon · Pruebas de control (Claude)
   Motor compartido por los cinco esquemas: pista, física arcade, rivales, disparos y dibujo.
   Un esquema solo entrega una intención por fotograma:
   { acelerar, girar, derrape, turbo, disparar, apuntar, asistencia, objetivo, autopiloto }. */
'use strict';

const Motor = (() => {
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const ang = (a) => {
    a = (a + Math.PI) % TAU;
    if (a < 0) a += TAU;
    return a - Math.PI;
  };

  const VUELTAS = 3;
  const LIMITE = 240;
  const FIS = { vmax: 560, acel: 650, freno: 1050, giro: 2.75, agarre: 9, derrape: 2.4, fuera: 4.5 };
  const ARMA = { vel: 1350, cadencia: 1 / 9, calor: 9, enfria: 42, vida: 0.62 };
  const RADIO = 22;
  const NADA = Object.freeze({ acelerar: 0, girar: 0 });

  // ---------- Pista ----------
  const CONTROL = [
    [0, 0], [1100, 0], [1700, 120], [2050, 500], [1950, 950], [1500, 1100], [1150, 900],
    [800, 1050], [500, 1450], [0, 1550], [-500, 1300], [-650, 800], [-500, 300], [-300, 60],
  ];

  function crearPista(ctrl, ancho, salida) {
    const n = ctrl.length;
    const crudo = [];
    for (let i = 0; i < n; i++) {
      const a = ctrl[(i - 1 + n) % n], b = ctrl[i], c = ctrl[(i + 1) % n], d = ctrl[(i + 2) % n];
      for (let k = 0; k < 24; k++) {
        const t = k / 24, t2 = t * t, t3 = t2 * t;
        const f = (p0, p1, p2, p3) =>
          0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
        crudo.push([f(a[0], b[0], c[0], d[0]), f(a[1], b[1], c[1], d[1])]);
      }
    }
    const m = crudo.length;
    const acum = [0];
    for (let i = 1; i <= m; i++) {
      const p = crudo[i - 1], q = crudo[i % m];
      acum.push(acum[i - 1] + Math.hypot(q[0] - p[0], q[1] - p[1]));
    }
    const largo = acum[m];
    const N = Math.round(largo / 12);
    const pts = [];
    for (let i = 0, j = 0; i < N; i++) {
      const s = (i * largo) / N;
      while (acum[j + 1] < s) j++;
      const p = crudo[j], q = crudo[(j + 1) % m];
      const t = (s - acum[j]) / (acum[j + 1] - acum[j] || 1);
      pts.push({ x: lerp(p[0], q[0], t), y: lerp(p[1], q[1], t) });
    }
    // La meta queda a mitad de la recta principal: la parrilla sale en línea recta.
    let i0 = 0;
    for (let i = 1; i < N; i++) if (Math.hypot(pts[i].x - salida[0], pts[i].y - salida[1]) < Math.hypot(pts[i0].x - salida[0], pts[i0].y - salida[1])) i0 = i;
    pts.push(...pts.splice(0, i0));
    for (let i = 0; i < N; i++) {
      const p = pts[(i - 1 + N) % N], q = pts[(i + 1) % N];
      const a = Math.atan2(q.y - p.y, q.x - p.x);
      Object.assign(pts[i], { ang: a, nx: -Math.sin(a), ny: Math.cos(a) });
    }
    // Curvatura acumulada en los próximos ~380 u: la usan el piloto automático y los rivales para frenar.
    for (let i = 0; i < N; i++) {
      let s = 0;
      for (let k = 0; k < 32; k++) s += Math.abs(ang(pts[(i + k + 1) % N].ang - pts[(i + k) % N].ang));
      pts[i].curva = s;
    }
    const linea = (lat) => {
      if (typeof Path2D === 'undefined') return null;
      const c = new Path2D();
      pts.forEach((p, i) => {
        const x = p.x + p.nx * lat, y = p.y + p.ny * lat;
        if (i) c.lineTo(x, y);
        else c.moveTo(x, y);
      });
      c.closePath();
      return c;
    };
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const p of pts) {
      x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y);
      x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y);
    }
    const medio = ancho / 2;
    const P = { pts, N, largo, medio, muro: medio + 150, camino: linea(0), caja: { x0, y0, x1, y1 } };
    P.carriles = [linea(-medio * 0.29), linea(medio * 0.29)];
    // Minimapa en su propio sistema de coordenadas.
    const s = Math.min(130 / (x1 - x0), 96 / (y1 - y0));
    P.mini = { s, x0, y0, w: (x1 - x0) * s, h: (y1 - y0) * s, camino: null };
    if (typeof Path2D !== 'undefined') {
      const c = new Path2D();
      pts.forEach((p, i) => {
        const x = (p.x - x0) * s, y = (p.y - y0) * s;
        if (i) c.lineTo(x, y);
        else c.moveTo(x, y);
      });
      c.closePath();
      P.mini.camino = c;
    }
    return P;
  }

  const pista = crearPista(CONTROL, 280, [760, 0]);

  function cercano(P, x, y, pista) {
    const N = P.N;
    const desde = pista == null ? 0 : pista - 40;
    const total = pista == null ? N : 81;
    let mejor = 0, md = Infinity;
    for (let k = 0; k < total; k++) {
      const i = (((desde + k) % N) + N) % N;
      const p = P.pts[i];
      const d = (p.x - x) ** 2 + (p.y - y) ** 2;
      if (d < md) { md = d; mejor = i; }
    }
    return mejor;
  }

  // ---------- Carrera ----------
  const RIVALES = [
    ['ONI', '13', '#ff5d5d', 0.93],
    ['BRASA', '21', '#ff9b4a', 0.9],
    ['VOLTIO', '04', '#7aa7ff', 0.95],
    ['NIEBLA', '33', '#b48cff', 0.88],
    ['GARRA', '09', '#7ef0a0', 0.91],
  ];

  function crearCarro(o) {
    return Object.assign(
      {
        tipo: 'carro', x: 0, y: 0, h: 0, vx: 0, vy: 0, idx: 0, vuelta: 0, maxVuelta: 0, lat: 0, fuera: false,
        hp: 5, hpMax: 5, giro: 0, giroDir: 1, turbo: 100, turboOn: false, calor: 0, sobrecalor: false,
        enfriar: 0, torreta: 0, flash: 0, fogonazo: 0, rend: 1, base: 1, carril: 0, carrilObj: 0, carrilT: 2,
        armaT: 3, iaTurboT: 0, meta: 0, golpeT: 9, esJugador: false, derrape: false,
      },
      o,
    );
  }

  function nuevaCarrera() {
    const P = pista, N = P.N;
    const orden = [0, 1, 2, 'J', 3, 4]; // Kiro sale cuarto.
    const carros = orden.map((r, k) => {
      const fila = Math.floor(k / 2), lado = k % 2 ? 1 : -1;
      const i = (N - 8 - fila * 9 - (k % 2) * 4 + N) % N;
      const p = P.pts[i];
      const lat = lado * 62;
      const datos =
        r === 'J'
          ? { esJugador: true, nombre: 'KIRO', num: '07', color: '#ffc247', hp: 100, hpMax: 100 }
          : { nombre: RIVALES[r][0], num: RIVALES[r][1], color: RIVALES[r][2], base: RIVALES[r][3], rend: RIVALES[r][3] };
      return crearCarro(
        Object.assign(datos, {
          x: p.x + p.nx * lat, y: p.y + p.ny * lat, h: p.ang, idx: i, torreta: p.ang,
          carril: lat, carrilObj: lat, armaT: 2.5 + Math.random() * 3,
        }),
      );
    });
    const marcas = [0.1, 0.17, 0.26, 0.34, 0.43, 0.52, 0.6, 0.68, 0.77, 0.86, 0.93];
    const laterales = [-70, 40, 0, 75, -40, 20, -80, 60, -10, 45, -55];
    const bidones = marcas.map((f, k) => {
      const i = Math.floor(f * N), p = P.pts[i];
      return { tipo: 'bidon', i, x: p.x + p.nx * laterales[k], y: p.y + p.ny * laterales[k], hp: 2, vivo: true, r: 17, flash: 0, vx: 0, vy: 0 };
    });
    return {
      pista: P, carros, jugador: carros[3], bidones, balas: [], part: [], eventos: [],
      t: 0, reloj: 0, estado: 'cuenta', cuenta: 3.2, finT: 0, puesto: 4, abandono: false,
      stats: { disparos: 0, impactos: 0, derribos: 0, bidones: 0, choques: 0, dano: 0, fuera: 0, trompos: 0, vueltas: [], vueltaT: 0 },
    };
  }

  const progreso = (g, c) => c.vuelta * g.pista.N + c.idx;
  const evento = (g, tipo, datos) => g.eventos.push(Object.assign({ tipo }, datos));

  function paso(g, ent, dt) {
    g.reloj += dt;
    if (g.estado === 'cuenta') {
      g.cuenta -= dt;
      if (g.cuenta <= 0) {
        g.estado = 'carrera';
        evento(g, 'salida');
      }
      particulas(g, dt);
      return;
    }
    if (g.estado === 'carrera') {
      g.t += dt;
      if (g.t >= LIMITE) terminar(g, true);
    }
    for (const c of g.carros) {
      let e;
      if (c.esJugador) {
        if (g.estado !== 'carrera') e = pilotoAuto(g, c, clamp(c.lat, -60, 60), 0.55);
        else if (ent.autopiloto) {
          const a = pilotoAuto(g, c, ent.autopiloto.carril, ent.autopiloto.ritmo || 0.96);
          e = Object.assign({}, ent, { acelerar: ent.acelerar < 0 ? ent.acelerar : a.acelerar, girar: a.girar });
        } else e = ent;
      } else e = pilotoIA(g, c, dt);
      conducir(g, c, e, dt);
      armas(g, c, e, dt);
    }
    choques(g);
    balas(g, dt);
    particulas(g, dt);
    const J = g.jugador;
    if (g.estado === 'carrera') g.puesto = 1 + g.carros.filter((c) => c !== J && progreso(g, c) > progreso(g, J)).length;
    J.golpeT += dt;
    if (J.golpeT > 2.5 && J.hp < J.hpMax) J.hp = Math.min(J.hpMax, J.hp + 4 * dt);
  }

  function conducir(g, c, e, dt) {
    const P = g.pista, N = P.N;
    c.flash = Math.max(0, c.flash - dt);
    c.fogonazo = Math.max(0, c.fogonazo - dt);
    if (c.giro > 0) {
      c.giro -= dt;
      c.h = ang(c.h + c.giroDir * 9 * Math.min(1, c.giro) * dt);
      const f = Math.exp(-1.8 * dt);
      c.vx *= f;
      c.vy *= f;
      c.turboOn = false;
      c.derrape = false;
      if (Math.random() < 0.5) humo(g, c.x, c.y, '#7d8f91');
    } else {
      const co = Math.cos(c.h), si = Math.sin(c.h);
      let vf = c.vx * co + c.vy * si;
      let vl = -c.vx * si + c.vy * co;
      const quiere = !!e.turbo && (c.turboOn ? c.turbo > 0 : c.turbo > 15);
      c.turboOn = quiere;
      c.turbo = quiere ? Math.max(0, c.turbo - 36 * dt) : Math.min(100, c.turbo + 7 * dt);
      const salud = c.esJugador ? 0.78 + 0.22 * (c.hp / c.hpMax) : 1;
      const vmax = FIS.vmax * c.rend * salud * (c.fuera ? 0.55 : 1) * (quiere ? 1.32 : 1);
      const acel = FIS.acel * (quiere ? 1.7 : 1);
      const th = clamp(e.acelerar || 0, -1, 1);
      if (th > 0.02) {
        const obj = vmax * th;
        if (vf < obj) vf = Math.min(obj, vf + acel * th * (1 - (0.55 * Math.max(0, vf)) / vmax) * dt);
        else vf = obj + (vf - obj) * Math.exp(-1.5 * dt);
      } else if (th < -0.02) {
        if (vf > 8) vf = Math.max(0, vf + FIS.freno * th * dt);
        else vf = Math.max(-vmax * 0.35, vf + acel * 0.6 * th * dt);
      } else {
        vf *= Math.exp(-0.7 * dt);
        if (vf > vmax) vf = vmax + (vf - vmax) * Math.exp(-1.5 * dt);
      }
      const rap = Math.abs(vf);
      const autoridad = clamp(rap / 130, 0, 1) * (1 - 0.32 * clamp(rap / FIS.vmax, 0, 1.3));
      const giro = clamp(e.girar || 0, -1, 1);
      c.h = ang(c.h + giro * FIS.giro * autoridad * (vf >= 0 ? 1 : -1) * (e.derrape ? 1.35 : 1) * dt);
      vl *= Math.exp(-(e.derrape ? FIS.derrape : c.fuera ? FIS.fuera : FIS.agarre) * dt);
      c.vx = vf * co - vl * si;
      c.vy = vf * si + vl * co;
      c.derrape = Math.abs(vl) > 110;
      if (c.turboOn && Math.random() < 0.7) humo(g, c.x - co * 26, c.y - si * 26, Math.random() < 0.5 ? '#ffc247' : '#ff8a3d', 0.25);
      if (c.derrape && Math.random() < 0.5) humo(g, c.x - co * 18, c.y - si * 18, '#5c6f72');
    }
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    const previo = c.idx;
    c.idx = cercano(P, c.x, c.y, c.idx);
    if (previo > N * 0.8 && c.idx < N * 0.2) cruzar(g, c, 1);
    else if (previo < N * 0.2 && c.idx > N * 0.8) cruzar(g, c, -1);
    const p = P.pts[c.idx];
    c.lat = (c.x - p.x) * p.nx + (c.y - p.y) * p.ny;
    c.fuera = Math.abs(c.lat) > P.medio + 6;
    const lim = P.muro - RADIO;
    if (Math.abs(c.lat) > lim) {
      const s = Math.sign(c.lat), exceso = Math.abs(c.lat) - lim;
      c.x -= p.nx * s * exceso;
      c.y -= p.ny * s * exceso;
      const vn = (c.vx * p.nx + c.vy * p.ny) * s;
      if (vn > 0) {
        c.vx -= p.nx * s * vn * 1.35;
        c.vy -= p.ny * s * vn * 1.35;
        c.vx *= 0.94;
        c.vy *= 0.94;
        if (vn > 140) {
          chispas(g, c.x + p.nx * s * RADIO, c.y + p.ny * s * RADIO, '#9ffcf0', 6);
          if (c.esJugador) evento(g, 'muro');
        }
      }
    }
    if (c.esJugador && g.estado === 'carrera' && c.fuera) g.stats.fuera += dt;
  }

  function cruzar(g, c, d) {
    c.vuelta += d;
    if (d < 0 || c.vuelta <= c.maxVuelta) return;
    c.maxVuelta = c.vuelta;
    if (!c.esJugador) {
      if (c.vuelta > VUELTAS && !c.meta) c.meta = g.t || 0.001;
      return;
    }
    if (g.estado !== 'carrera') return;
    if (c.vuelta >= 2) {
      g.stats.vueltas.push(g.t - g.stats.vueltaT);
      g.stats.vueltaT = g.t;
      reponerBidones(g);
    }
    if (c.vuelta > VUELTAS) terminar(g, false);
    else if (c.vuelta >= 2) evento(g, 'vuelta', { n: c.vuelta });
  }

  function terminar(g, abandono) {
    const J = g.jugador;
    g.estado = 'fin';
    g.finT = 1.6;
    g.abandono = abandono;
    J.meta = g.t;
    g.puesto = 1 + g.carros.filter((c) => c !== J && progreso(g, c) > progreso(g, J)).length;
    evento(g, 'meta', { puesto: g.puesto, abandono });
  }

  function reponerBidones(g) {
    const J = g.jugador;
    for (const b of g.bidones) {
      if (!b.vivo && Math.hypot(b.x - J.x, b.y - J.y) > 420) {
        b.vivo = true;
        b.hp = 2;
      }
    }
  }

  // ---------- Pilotos automáticos ----------
  function pilotoAuto(g, c, lateral, ritmo) {
    const P = g.pista, N = P.N;
    const sp = Math.hypot(c.vx, c.vy);
    const p = P.pts[(c.idx + 12 + Math.floor(sp / 38)) % N];
    const tx = p.x + p.nx * lateral, ty = p.y + p.ny * lateral;
    const dif = ang(Math.atan2(ty - c.y, tx - c.x) - c.h);
    const vObj = FIS.vmax * ritmo * clamp(1.1 - P.pts[c.idx].curva * 0.32, 0.6, 1);
    return { acelerar: sp < vObj ? 1 : sp > vObj * 1.1 ? -0.5 : 0.25, girar: clamp(dif * 2.6, -1, 1) };
  }

  function pilotoIA(g, c, dt) {
    if (g.estado === 'cuenta') return NADA;
    const P = g.pista, N = P.N, J = g.jugador;
    c.carrilT -= dt;
    if (c.carrilT <= 0) {
      c.carrilT = 2 + Math.random() * 3;
      c.carrilObj = (Math.random() * 2 - 1) * P.medio * 0.55;
    }
    for (const b of g.bidones) {
      if (!b.vivo) continue;
      const k = (b.i - c.idx + N) % N;
      if (k > 4 && k < 30) {
        const p = P.pts[b.i];
        const latB = (b.x - p.x) * p.nx + (b.y - p.y) * p.ny;
        if (Math.abs(latB - c.carrilObj) < 55) c.carrilObj = clamp(latB > 0 ? latB - 95 : latB + 95, -P.medio * 0.7, P.medio * 0.7);
      }
    }
    c.carril = lerp(c.carril, c.carrilObj, clamp(dt * 1.4, 0, 1));
    const dif = (progreso(g, c) - progreso(g, J)) / N;
    const banda = J.meta ? 0 : dif > 0.12 ? -0.05 : dif < -0.12 ? 0.07 : 0;
    c.rend = lerp(c.rend, c.base + banda, dt * 0.5);
    if (c.iaTurboT > 0) c.iaTurboT -= dt;
    else if (c.turbo > 90 && P.pts[c.idx].curva < 0.3 && Math.random() < dt * 0.4) c.iaTurboT = 1.6;
    const a = pilotoAuto(g, c, c.carril, c.rend);
    return { acelerar: a.acelerar, girar: a.girar, turbo: c.iaTurboT > 0 };
  }

  // ---------- Armas ----------
  function armas(g, c, e, dt) {
    c.enfriar -= dt;
    c.calor = Math.max(0, c.calor - ARMA.enfria * dt);
    if (c.sobrecalor && c.calor < 30) c.sobrecalor = false;
    const obj = e.apuntar != null ? e.apuntar : c.h;
    const d = ang(obj - c.torreta), max = 13 * dt;
    c.torreta = ang(c.torreta + clamp(d, -max, max));
    if (!c.esJugador) return disparoIA(g, c, dt);
    if (!e.disparar || g.estado !== 'carrera' || c.giro > 0) return;
    let a = e.apuntar != null ? c.torreta : c.h;
    if (e.asistencia) {
      const o = buscarObjetivo(g, c, a, e.asistencia, 950);
      if (o) a = anguloGuiado(c, o);
    }
    disparar(g, c, a, false);
  }

  function disparoIA(g, c, dt) {
    c.armaT -= dt;
    if (c.armaT > 0 || g.estado !== 'carrera' || c.giro > 0) return;
    c.armaT = 3 + Math.random() * 2.5;
    const J = g.jugador;
    if (J.meta || J.giro > 0) return;
    const dx = J.x - c.x, dy = J.y - c.y, d = Math.hypot(dx, dy);
    if (d > 620 || d < 60 || Math.abs(ang(Math.atan2(dy, dx) - c.h)) > 0.5) return;
    const t = d / 950;
    const a = Math.atan2(dy + (J.vy - c.vy) * t, dx + (J.vx - c.vx) * t);
    disparar(g, c, a + (Math.random() - 0.5) * 0.12, true);
  }

  function disparar(g, c, a, enemigo) {
    if (!enemigo) {
      if (c.enfriar > 0 || c.sobrecalor) return false;
      c.enfriar = ARMA.cadencia;
      c.calor += ARMA.calor;
      if (c.calor >= 100) {
        c.calor = 100;
        c.sobrecalor = true;
        evento(g, 'sobrecalor');
      }
      g.stats.disparos++;
    }
    const v = enemigo ? 950 : ARMA.vel, co = Math.cos(a), si = Math.sin(a);
    g.balas.push({ x: c.x + co * 24, y: c.y + si * 24, vx: co * v + c.vx, vy: si * v + c.vy, t: enemigo ? 0.75 : ARMA.vida, de: c, enemigo });
    c.fogonazo = 0.06;
    return true;
  }

  function objetivos(g) {
    const l = [];
    for (const c of g.carros) if (!c.esJugador && c.giro <= 0) l.push(c);
    for (const b of g.bidones) if (b.vivo) l.push(b);
    return l;
  }

  function buscarObjetivo(g, c, a, cono, alcance) {
    let mejor = null, ms = Infinity;
    for (const o of objetivos(g)) {
      const dx = o.x - c.x, dy = o.y - c.y, d = Math.hypot(dx, dy);
      if (d > alcance || d < 30) continue;
      const da = Math.abs(ang(Math.atan2(dy, dx) - a));
      if (da > cono) continue;
      const s = da * 1.3 + d / 900 + (o.tipo === 'bidon' ? 0.25 : 0);
      if (s < ms) { ms = s; mejor = o; }
    }
    return mejor;
  }

  function objetivoValido(g, o, cono, alcance) {
    const J = g.jugador;
    if (!o || (o.tipo === 'bidon' ? !o.vivo : o.giro > 0)) return false;
    const dx = o.x - J.x, dy = o.y - J.y;
    if (dx * dx + dy * dy > alcance * alcance) return false;
    return Math.abs(ang(Math.atan2(dy, dx) - J.h)) <= cono;
  }

  function anguloGuiado(c, o) {
    const dx = o.x - c.x, dy = o.y - c.y, t = Math.hypot(dx, dy) / ARMA.vel;
    return Math.atan2(dy + ((o.vy || 0) - c.vy) * t, dx + ((o.vx || 0) - c.vx) * t);
  }

  function segCirc(x0, y0, x1, y1, cx, cy, r) {
    const dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy || 1;
    const t = clamp(((cx - x0) * dx + (cy - y0) * dy) / l2, 0, 1);
    const px = x0 + dx * t - cx, py = y0 + dy * t - cy;
    return px * px + py * py < r * r;
  }

  function golpearJugador(g, dano) {
    const J = g.jugador;
    if (J.meta) return;
    J.hp -= dano;
    J.flash = 0.12;
    J.golpeT = 0;
    g.stats.dano += dano;
    evento(g, 'golpe', { dano });
    if (J.hp <= 0) {
      J.hp = J.hpMax * 0.5;
      J.giro = 1;
      J.giroDir = Math.random() < 0.5 ? -1 : 1;
      g.stats.trompos++;
      evento(g, 'trompo');
    }
  }

  function balas(g, dt) {
    const J = g.jugador;
    for (const b of g.balas) {
      const x0 = b.x, y0 = b.y;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.t -= dt;
      if (b.enemigo) {
        if (J.giro <= 0 && !J.meta && segCirc(x0, y0, b.x, b.y, J.x, J.y, RADIO)) {
          b.t = 0;
          chispas(g, b.x, b.y, '#ff5d5d', 8);
          golpearJugador(g, 7);
        }
        continue;
      }
      for (const c of g.carros) {
        if (c.esJugador || !segCirc(x0, y0, b.x, b.y, c.x, c.y, RADIO + 1)) continue;
        b.t = 0;
        chispas(g, b.x, b.y, '#9ffcf0', 6);
        if (g.estado === 'carrera') g.stats.impactos++;
        if (c.giro > 0) break;
        c.hp--;
        c.flash = 0.1;
        if (c.hp <= 0) {
          c.hp = c.hpMax;
          c.giro = 1.4;
          c.giroDir = Math.random() < 0.5 ? -1 : 1;
          if (g.estado === 'carrera') {
            g.stats.derribos++;
            evento(g, 'derribo', { nombre: c.nombre });
          }
          for (let k = 0; k < 14; k++) humo(g, c.x, c.y, '#ff8a3d', 0.6);
        }
        break;
      }
      if (b.t <= 0) continue;
      for (const o of g.bidones) {
        if (!o.vivo || !segCirc(x0, y0, b.x, b.y, o.x, o.y, o.r + 3)) continue;
        b.t = 0;
        if (g.estado === 'carrera') g.stats.impactos++;
        o.hp--;
        o.flash = 0.1;
        chispas(g, b.x, b.y, '#ffc247', 5);
        if (o.hp <= 0) {
          explotar(g, o);
          if (g.estado === 'carrera') g.stats.bidones++;
        }
        break;
      }
    }
    g.balas = g.balas.filter((b) => b.t > 0);
  }

  function explotar(g, o) {
    o.vivo = false;
    for (let k = 0; k < 22; k++) {
      const a = Math.random() * TAU, v = 80 + Math.random() * 260;
      g.part.push({ x: o.x, y: o.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0.5 + Math.random() * 0.4, max: 0.9, c: k % 3 ? '#ff8a3d' : '#ffc247', s: 8 + Math.random() * 8 });
    }
  }

  function choques(g) {
    const cs = g.carros;
    for (let i = 0; i < cs.length; i++) {
      const a = cs[i];
      for (let j = i + 1; j < cs.length; j++) {
        const b = cs[j];
        const dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy, min = RADIO * 2;
        if (d2 >= min * min || d2 === 0) continue;
        const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, sobra = (min - d) / 2;
        a.x -= nx * sobra; a.y -= ny * sobra;
        b.x += nx * sobra; b.y += ny * sobra;
        const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (vn < 0) {
          const imp = (-(1 + 0.3) * vn) / 2;
          a.vx -= imp * nx; a.vy -= imp * ny;
          b.vx += imp * nx; b.vy += imp * ny;
          if (-vn > 160) chispas(g, a.x + nx * RADIO, a.y + ny * RADIO, '#e9e2cf', 5);
        }
      }
      for (const o of g.bidones) {
        if (!o.vivo) continue;
        const dx = a.x - o.x, dy = a.y - o.y, r = RADIO + o.r;
        if (dx * dx + dy * dy >= r * r) continue;
        explotar(g, o);
        a.vx *= 0.45;
        a.vy *= 0.45;
        if (a.esJugador) {
          if (g.estado === 'carrera') g.stats.choques++;
          evento(g, 'choque');
          golpearJugador(g, 10);
        }
      }
    }
  }

  // ---------- Partículas ----------
  function chispas(g, x, y, c, n) {
    for (let k = 0; k < n; k++) {
      const a = Math.random() * TAU, v = 60 + Math.random() * 240;
      g.part.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0.25 + Math.random() * 0.2, max: 0.45, c, s: 4 + Math.random() * 3 });
    }
  }
  function humo(g, x, y, c, vida = 0.45) {
    g.part.push({ x: x + (Math.random() - 0.5) * 10, y: y + (Math.random() - 0.5) * 10, vx: (Math.random() - 0.5) * 40, vy: (Math.random() - 0.5) * 40, t: vida, max: vida, c, s: 7 + Math.random() * 6 });
  }
  function particulas(g, dt) {
    const f = Math.exp(-3 * dt);
    for (const p of g.part) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= f;
      p.vy *= f;
      p.t -= dt;
    }
    g.part = g.part.filter((p) => p.t > 0);
    if (g.part.length > 450) g.part.splice(0, g.part.length - 450);
    for (const b of g.bidones) b.flash = Math.max(0, b.flash - dt);
  }

  // ---------- Cámara ----------
  function camara(g, cam, modo, w, h, dt) {
    const J = g.jugador, sp = Math.hypot(J.vx, J.vy), primera = cam.z == null;
    const fija = modo.camara === 'fija';
    const zObj = Math.sqrt(w * h) / ((modo.lejos || 1) * (1000 + sp * 0.6));
    const k = primera ? 1 : 1 - Math.exp(-7 * dt);
    cam.z = primera ? zObj : lerp(cam.z, zObj, 1 - Math.exp(-1.8 * dt));
    const ade = 0.3;
    cam.x = primera ? J.x : lerp(cam.x, J.x + J.vx * ade, k);
    cam.y = primera ? J.y : lerp(cam.y, J.y + J.vy * ade, k);
    cam.ax = w / 2;
    cam.ay = fija ? h / 2 : h * 0.6;
    if (fija) cam.rot = 0;
    else {
      const rumbo = J.giro > 0 && sp > 60 ? Math.atan2(J.vy, J.vx) : J.h;
      const obj = -Math.PI / 2 - rumbo;
      cam.rot = primera || cam.rot == null ? obj : ang(cam.rot + ang(obj - cam.rot) * (1 - Math.exp(-4.5 * dt)));
    }
  }

  function aPantalla(cam, x, y) {
    const dx = (x - cam.x) * cam.z, dy = (y - cam.y) * cam.z, co = Math.cos(cam.rot), si = Math.sin(cam.rot);
    return { x: cam.ax + dx * co - dy * si, y: cam.ay + dx * si + dy * co };
  }
  function aMundo(cam, sx, sy) {
    const dx = sx - cam.ax, dy = sy - cam.ay, co = Math.cos(cam.rot), si = Math.sin(cam.rot);
    return { x: cam.x + (dx * co + dy * si) / cam.z, y: cam.y + (-dx * si + dy * co) / cam.z };
  }

  // ---------- Dibujo ----------
  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function circulo(ctx, x, y, r) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
  }

  function dibujarCarro(ctx, c) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.fillStyle = 'rgba(0,0,0,.38)';
    ctx.rotate(c.h);
    rr(ctx, -20, -9, 46, 26, 7);
    ctx.fill();
    ctx.fillStyle = '#05090a';
    ctx.fillRect(-17, -16, 12, 6);
    ctx.fillRect(-17, 10, 12, 6);
    ctx.fillRect(9, -16, 11, 6);
    ctx.fillRect(9, 10, 11, 6);
    ctx.fillStyle = c.flash > 0 ? '#ffffff' : c.color;
    rr(ctx, -23, -12, 46, 24, 7);
    ctx.fill();
    ctx.fillStyle = 'rgba(6,18,22,.25)';
    ctx.fillRect(-23, -3, 46, 6);
    ctx.fillStyle = '#0d1f24';
    rr(ctx, -6, -8, 15, 16, 4);
    ctx.fill();
    ctx.fillStyle = '#dffcf6';
    ctx.fillRect(19, -10, 4, 5);
    ctx.fillRect(19, 5, 4, 5);
    if (c.turboOn) {
      ctx.fillStyle = Math.random() < 0.5 ? '#ffc247' : '#ff8a3d';
      ctx.beginPath();
      ctx.moveTo(-23, -7);
      ctx.lineTo(-40 - Math.random() * 14, 0);
      ctx.lineTo(-23, 7);
      ctx.fill();
    }
    ctx.restore();
  }

  function dibujar(ctx, g, cam, w, h, dpr, ent, margen, opciones) {
    const P = g.pista, J = g.jugador;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#0a1a1e';
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.translate(cam.ax, cam.ay);
    ctx.rotate(cam.rot);
    ctx.scale(cam.z, cam.z);
    ctx.translate(-cam.x, -cam.y);

    // Cuadrícula del suelo: da sensación de velocidad.
    const r = Math.hypot(w, h) / cam.z / 2 + 200, paso = 200;
    ctx.strokeStyle = '#12292e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let x = Math.floor((cam.x - r) / paso) * paso; x < cam.x + r; x += paso) {
      ctx.moveTo(x, cam.y - r);
      ctx.lineTo(x, cam.y + r);
    }
    for (let y = Math.floor((cam.y - r) / paso) * paso; y < cam.y + r; y += paso) {
      ctx.moveTo(cam.x - r, y);
      ctx.lineTo(cam.x + r, y);
    }
    ctx.stroke();

    // Pista: muro, escapatoria, pianos, asfalto y línea central.
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#2f6a6a';
    ctx.lineWidth = P.muro * 2 + 12;
    ctx.stroke(P.camino);
    ctx.strokeStyle = '#0f2328';
    ctx.lineWidth = P.muro * 2 - 2;
    ctx.stroke(P.camino);
    ctx.strokeStyle = '#ff8a3d';
    ctx.lineWidth = P.medio * 2 + 22;
    ctx.stroke(P.camino);
    ctx.setLineDash([34, 34]);
    ctx.strokeStyle = '#e9e2cf';
    ctx.stroke(P.camino);
    ctx.setLineDash([]);
    ctx.strokeStyle = '#25333a';
    ctx.lineWidth = P.medio * 2;
    ctx.stroke(P.camino);
    ctx.lineWidth = 5;
    if (ent && ent.autopiloto) {
      ctx.setLineDash([26, 40]);
      ctx.strokeStyle = 'rgba(95,227,210,.32)';
      ctx.stroke(P.carriles[0]);
      ctx.stroke(P.carriles[1]);
    } else {
      ctx.setLineDash([46, 54]);
      ctx.strokeStyle = 'rgba(233,226,207,.22)';
      ctx.stroke(P.camino);
    }
    ctx.setLineDash([]);

    // Meta a cuadros.
    const s0 = P.pts[0];
    ctx.save();
    ctx.translate(s0.x, s0.y);
    ctx.rotate(s0.ang);
    const n = Math.round((P.medio * 2) / 20);
    for (let k = 0; k < n; k++) {
      for (let f = 0; f < 2; f++) {
        ctx.fillStyle = (k + f) % 2 ? '#e9e2cf' : '#0b1416';
        ctx.fillRect(-14 + f * 14, -P.medio + k * 20, 14, 20);
      }
    }
    ctx.restore();

    // Bidones.
    for (const b of g.bidones) {
      if (!b.vivo) continue;
      ctx.fillStyle = 'rgba(0,0,0,.35)';
      circulo(ctx, b.x + 4, b.y + 5, b.r);
      ctx.fill();
      ctx.fillStyle = b.flash > 0 ? '#fff' : '#ff8a3d';
      circulo(ctx, b.x, b.y, b.r);
      ctx.fill();
      ctx.strokeStyle = '#ffc247';
      ctx.lineWidth = 4;
      circulo(ctx, b.x, b.y, b.r - 6);
      ctx.stroke();
      if (b.hp < 2) {
        ctx.strokeStyle = '#0a1a1e';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(b.x - 8, b.y - 6);
        ctx.lineTo(b.x + 6, b.y + 7);
        ctx.stroke();
      }
    }

    // Partículas bajo los carros.
    for (const p of g.part) {
      ctx.globalAlpha = clamp(p.t / p.max, 0, 1);
      ctx.fillStyle = p.c;
      ctx.fillRect(p.x - p.s / 2, p.y - p.s / 2, p.s, p.s);
    }
    ctx.globalAlpha = 1;

    // Carros.
    ctx.strokeStyle = 'rgba(95,227,210,.6)';
    ctx.lineWidth = 3;
    circulo(ctx, J.x, J.y, 34);
    ctx.stroke();
    for (const c of g.carros) if (!c.esJugador) dibujarCarro(ctx, c);
    dibujarCarro(ctx, J);

    // Torreta de Kiro y línea de puntería.
    ctx.save();
    ctx.translate(J.x, J.y);
    ctx.rotate(J.torreta);
    if (ent && ent.linea) {
      ctx.strokeStyle = 'rgba(159,252,240,.22)';
      ctx.lineWidth = 3;
      ctx.setLineDash([14, 16]);
      ctx.beginPath();
      ctx.moveTo(30, 0);
      ctx.lineTo(560, 0);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.fillStyle = J.sobrecalor ? '#ff6b6b' : '#c9fff6';
    ctx.fillRect(2, -3, J.fogonazo > 0 ? 22 : 26, 6);
    ctx.fillStyle = '#10272d';
    circulo(ctx, 0, 0, 8);
    ctx.fill();
    ctx.strokeStyle = '#5fe3d2';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    if (J.fogonazo > 0) {
      ctx.fillStyle = 'rgba(223,252,246,.85)';
      circulo(ctx, 31, 0, 7);
      ctx.fill();
    }
    ctx.restore();

    // Balas.
    ctx.lineCap = 'round';
    for (const enemigo of [false, true]) {
      ctx.strokeStyle = enemigo ? '#ff5d5d' : '#9ffcf0';
      ctx.lineWidth = enemigo ? 7 : 6;
      ctx.beginPath();
      for (const b of g.balas) {
        if (b.enemigo !== enemigo) continue;
        const sp = Math.hypot(b.vx, b.vy) || 1;
        ctx.moveTo(b.x - (b.vx / sp) * 26, b.y - (b.vy / sp) * 26);
        ctx.lineTo(b.x, b.y);
      }
      ctx.stroke();
    }
    ctx.restore();

    // ---- Capa de pantalla ----
    ctx.font = '700 11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    for (const c of g.carros) {
      if (c.esJugador) continue;
      const p = aPantalla(cam, c.x, c.y);
      if (p.x < -40 || p.y < -40 || p.x > w + 40 || p.y > h + 40) continue;
      const y = p.y - 34 * Math.max(0.7, cam.z);
      ctx.fillStyle = 'rgba(6,18,22,.7)';
      ctx.fillRect(p.x - 17, y - 11, 34, 14);
      ctx.fillStyle = c.color;
      ctx.fillText(c.num, p.x, y);
      if (c.hp < c.hpMax || c.giro > 0) {
        ctx.fillStyle = '#061216';
        ctx.fillRect(p.x - 17, y + 4, 34, 5);
        ctx.fillStyle = c.giro > 0 ? '#ff6b6b' : '#5fe3d2';
        ctx.fillRect(p.x - 17, y + 4, c.giro > 0 ? 34 : (34 * c.hp) / c.hpMax, 5);
      }
    }
    if (ent && ent.objetivo) {
      const o = ent.objetivo;
      if (o.tipo === 'bidon' ? o.vivo : o.giro <= 0) {
        const p = aPantalla(cam, o.x, o.y), rr2 = 26 + Math.sin(g.reloj * 10) * 3;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(g.reloj * 2);
        ctx.strokeStyle = '#ffc247';
        ctx.lineWidth = 3;
        for (let k = 0; k < 4; k++) {
          ctx.rotate(Math.PI / 2);
          ctx.beginPath();
          ctx.moveTo(rr2, rr2 - 9);
          ctx.lineTo(rr2, rr2);
          ctx.lineTo(rr2 - 9, rr2);
          ctx.stroke();
        }
        ctx.restore();
      }
    }
    if (ent && ent.mira) {
      const m = ent.mira;
      ctx.strokeStyle = 'rgba(159,252,240,.85)';
      ctx.lineWidth = 2;
      circulo(ctx, m.x, m.y, 14);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(m.x - 22, m.y); ctx.lineTo(m.x - 8, m.y);
      ctx.moveTo(m.x + 8, m.y); ctx.lineTo(m.x + 22, m.y);
      ctx.moveTo(m.x, m.y - 22); ctx.lineTo(m.x, m.y - 8);
      ctx.moveTo(m.x, m.y + 8); ctx.lineTo(m.x, m.y + 22);
      ctx.stroke();
    }

    // Minimapa.
    if (opciones && opciones.minimapa && P.mini.camino) {
      const mm = P.mini;
      const x0 = w - mm.w - 18 - margen.r, y0 = 60 + margen.t;
      ctx.save();
      ctx.translate(x0, y0);
      ctx.fillStyle = 'rgba(6,18,22,.72)';
      rr(ctx, -8, -8, mm.w + 16, mm.h + 16, 8);
      ctx.fill();
      ctx.strokeStyle = '#2c5456';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.strokeStyle = '#5c7f7c';
      ctx.lineWidth = 4;
      ctx.lineJoin = 'round';
      ctx.stroke(mm.camino);
      for (const c of g.carros) {
        const x = (c.x - mm.x0) * mm.s, y = (c.y - mm.y0) * mm.s;
        ctx.fillStyle = c.color;
        circulo(ctx, x, y, c.esJugador ? 5 : 3.2);
        ctx.fill();
        if (c.esJugador) {
          ctx.strokeStyle = '#061216';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  }

  return {
    VUELTAS, LIMITE, FIS, ARMA, NADA, clamp, lerp, ang,
    pista, nuevaCarrera, paso, camara, dibujar, aPantalla, aMundo,
    objetivos, buscarObjetivo, objetivoValido, anguloGuiado, pilotoAuto, progreso,
  };
})();

if (typeof module !== 'undefined') module.exports = Motor;
