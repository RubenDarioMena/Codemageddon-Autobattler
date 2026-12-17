/* Codemageddon · Pruebas de control (Claude)
   Entradas (teclado, ratón, toques, mando), menú, bucle de juego, HUD y registro de resultados. */
'use strict';

(() => {
  const $ = (s) => document.querySelector(s);
  const lienzo = $('#lienzo');
  const ctx = lienzo.getContext('2d', { alpha: false });
  const zona = $('#juego');
  const capaControles = $('#controles');
  const PASO = 1 / 60;

  // ---------- Pantalla ----------
  const sonda = document.createElement('div');
  sonda.style.cssText =
    'position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
  document.body.appendChild(sonda);
  let W = 0, H = 0, DPR = 1, version = 0;
  const margen = { t: 0, r: 0, b: 0, l: 0 };
  function redimensionar() {
    DPR = Math.min(2, window.devicePixelRatio || 1);
    W = window.innerWidth;
    H = window.innerHeight;
    lienzo.width = Math.round(W * DPR);
    lienzo.height = Math.round(H * DPR);
    const cs = getComputedStyle(sonda);
    margen.t = parseFloat(cs.paddingTop) || 0;
    margen.r = parseFloat(cs.paddingRight) || 0;
    margen.b = parseFloat(cs.paddingBottom) || 0;
    margen.l = parseFloat(cs.paddingLeft) || 0;
    version++;
    $('#mGira').hidden = !(entrada.tactil && H > W);
  }

  // ---------- Entradas ----------
  const entrada = {
    teclas: new Set(),
    pulsadas: new Set(),
    punteros: new Map(),
    gestos: [],
    raton: { x: 0, y: 0, botones: 0, visto: false, rueda: 0 },
    tactil: window.matchMedia('(pointer: coarse)').matches,
  };
  function ponerTactil(v) {
    if (entrada.tactil === v) return;
    entrada.tactil = v;
    document.body.classList.toggle('tactil', v);
    $('#mGira').hidden = !(v && H > W);
    version++;
    if (modo === 'menu') pintarMenu();
  }
  document.body.classList.toggle('tactil', entrada.tactil);

  const TECLAS_JUEGO = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight']);
  addEventListener('keydown', (e) => {
    if (modo === 'juego' && TECLAS_JUEGO.has(e.code)) e.preventDefault();
    if (e.repeat) return;
    if ((e.code === 'Escape' || e.code === 'KeyP') && (modo === 'juego' || modo === 'pausa')) {
      if (modo === 'juego') pausar();
      else seguir();
      return;
    }
    entrada.teclas.add(e.code);
    entrada.pulsadas.add(e.code);
    ponerTactil(false);
  });
  addEventListener('keyup', (e) => entrada.teclas.delete(e.code));
  addEventListener('blur', () => {
    entrada.teclas.clear();
    entrada.punteros.clear();
    entrada.raton.botones = 0;
  });

  addEventListener(
    'pointerdown',
    (e) => {
      ponerTactil(e.pointerType === 'touch' || e.pointerType === 'pen');
    },
    true,
  );
  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse' && (e.movementX || e.movementY)) ponerTactil(false);
  });

  zona.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.ui')) return;
    e.preventDefault();
    try {
      zona.setPointerCapture(e.pointerId);
    } catch {}
    const p = { id: e.pointerId, tipo: e.pointerType, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t0: performance.now(), nuevo: true };
    entrada.punteros.set(e.pointerId, p);
    if (e.pointerType === 'mouse') {
      Object.assign(entrada.raton, { x: e.clientX, y: e.clientY, botones: e.buttons, visto: true });
    }
  });
  zona.addEventListener('pointermove', (e) => {
    const p = entrada.punteros.get(e.pointerId);
    if (p) {
      p.x = e.clientX;
      p.y = e.clientY;
    }
    if (e.pointerType === 'mouse') Object.assign(entrada.raton, { x: e.clientX, y: e.clientY, botones: e.buttons, visto: true });
  });
  const soltar = (e, cancelado) => {
    const p = entrada.punteros.get(e.pointerId);
    if (e.pointerType === 'mouse') entrada.raton.botones = e.buttons;
    if (!p) return;
    entrada.punteros.delete(e.pointerId);
    if (!cancelado) {
      entrada.gestos.push({ id: p.id, tipo: p.tipo, x0: p.x0, y0: p.y0, x: p.x, y: p.y, dx: p.x - p.x0, dy: p.y - p.y0, dt: performance.now() - p.t0 });
    }
  };
  zona.addEventListener('pointerup', (e) => soltar(e, false));
  zona.addEventListener('pointercancel', (e) => soltar(e, true));
  zona.addEventListener('contextmenu', (e) => e.preventDefault());
  zona.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      entrada.raton.rueda += e.deltaY;
    },
    { passive: false },
  );
  document.addEventListener('gesturestart', (e) => e.preventDefault());

  const cacheRect = new WeakMap();
  function rect(el) {
    let c = cacheRect.get(el);
    if (!c || c.v !== version) {
      c = { v: version, r: el.getBoundingClientRect() };
      cacheRect.set(el, c);
    }
    return c.r;
  }
  function mando() {
    const lista = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const m of lista) {
      if (m && m.connected) {
        const activo = m.buttons.some((b) => b.pressed) || m.axes.some((a) => Math.abs(a) > 0.3);
        if (activo) ponerTactil(false);
        return m;
      }
    }
    return null;
  }

  // ---------- API para los esquemas ----------
  const api = {
    get g() { return g; },
    get j() { return g.jugador; },
    get w() { return W; },
    get h() { return H; },
    get tactil() { return entrada.tactil; },
    entrada,
    capa: capaControles,
    tecla: (...codigos) => codigos.some((c) => entrada.teclas.has(c)),
    pulso: (...codigos) => codigos.some((c) => entrada.pulsadas.has(c)),
    mando,
    aMundo: (x, y) => Motor.aMundo(cam, x, y),
    aPantalla: (x, y) => Motor.aPantalla(cam, x, y),
    dentro(p, el, m = 10) {
      const r = rect(el);
      if (!r.width) return false;
      return p.x >= r.left - m && p.x <= r.right + m && p.y >= r.top - m && p.y <= r.bottom + m;
    },
    buscar: (a, cono, alcance) => Motor.buscarObjetivo(g, g.jugador, a, cono, alcance),
    valido: (o, cono, alcance) => Motor.objetivoValido(g, o, cono, alcance),
    anguloA: (o) => Motor.anguloGuiado(g.jugador, o),
    tocarObjetivo(sx, sy, radio) {
      let mejor = null, md = radio;
      for (const o of Motor.objetivos(g)) {
        const p = Motor.aPantalla(cam, o.x, o.y), d = Math.hypot(p.x - sx, p.y - sy);
        if (d < md) {
          md = d;
          mejor = o;
        }
      }
      return mejor;
    },
  };

  // ---------- Registro ----------
  const CLAVE = 'codemageddon-claude-controles-v1';
  function leerDatos() {
    try {
      return JSON.parse(localStorage.getItem(CLAVE)) || {};
    } catch {
      return {};
    }
  }
  function guardarDatos(d) {
    try {
      localStorage.setItem(CLAVE, JSON.stringify(d));
    } catch {}
  }
  const dispositivo = () => (entrada.tactil ? 'tactil' : 'escritorio');
  const NOMBRE_DISP = { tactil: 'Táctil', escritorio: 'Escritorio' };
  const reloj = (s) => {
    if (s == null) return '—';
    const m = Math.floor(s / 60), r = s - m * 60;
    return `${m}:${r < 10 ? '0' : ''}${r.toFixed(1)}`;
  };
  const pct = (v) => `${Math.round(v * 100)} %`;
  const estrellas = (n) => (n ? '★'.repeat(n) + '☆'.repeat(5 - n) : '—');

  // ---------- Estado ----------
  let g = null, esquema = null, modo = 'menu', cam = {}, acum = 0, ultimo = performance.now();
  let registroActual = null;

  function demo() {
    g = Motor.nuevaCarrera();
    g.estado = 'carrera';
    g.demo = true;
    cam = {};
  }

  function jugar(id) {
    const e = Esquemas.lista.find((x) => x.id === id);
    if (!e) return;
    if (e.permiso) e.permiso();
    if (esquema) esquema.desmontar(api);
    capaControles.innerHTML = '';
    esquema = e;
    esquema.montar(api);
    version++;
    g = Motor.nuevaCarrera();
    cam = {};
    acum = 0;
    modo = 'juego';
    entrada.punteros.clear();
    $('#menu').hidden = true;
    $('#resultado').hidden = true;
    $('#pausa').hidden = true;
    $('#hud').hidden = false;
    $('#leyenda').hidden = false;
    $('#leyenda').textContent = e.leyenda;
    $('#hEsquema').textContent = `${e.n} · ${e.nombre}`;
    $('#avisos').innerHTML = '';
    hudPrevio = {};
    history.replaceState(null, '', `#${e.id}`);
  }

  function volverMenu() {
    if (esquema) esquema.desmontar(api);
    capaControles.innerHTML = '';
    esquema = null;
    modo = 'menu';
    demo();
    $('#hud').hidden = true;
    $('#leyenda').hidden = true;
    $('#cuenta').hidden = true;
    $('#pausa').hidden = true;
    $('#resultado').hidden = true;
    $('#menu').hidden = false;
    pintarMenu();
  }

  function pausar() {
    if (modo !== 'juego') return;
    modo = 'pausa';
    entrada.teclas.clear();
    entrada.punteros.clear();
    $('#pEsquema').textContent = `${esquema.n} · ${esquema.nombre}`;
    $('#pausa').hidden = false;
  }
  function seguir() {
    if (modo !== 'pausa') return;
    modo = 'juego';
    $('#pausa').hidden = true;
    ultimo = performance.now();
  }
  $('#bPausa').addEventListener('click', pausar);
  $('#pSeguir').addEventListener('click', seguir);
  $('#pReiniciar').addEventListener('click', () => jugar(esquema.id));
  $('#pMenu').addEventListener('click', volverMenu);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pausar();
  });

  // ---------- Resultado ----------
  function resultado() {
    modo = 'resultado';
    const s = g.stats, J = g.jugador, disp = dispositivo();
    const r = {
      t: g.abandono ? null : J.meta,
      puesto: g.puesto,
      precision: s.disparos ? s.impactos / s.disparos : 0,
      disparos: s.disparos,
      derribos: s.derribos,
      bidones: s.bidones,
      choques: s.choques,
      dano: Math.round(s.dano),
      trompos: s.trompos,
      fuera: s.fuera / Math.max(1, g.t),
      mejorVuelta: s.vueltas.length ? Math.min(...s.vueltas) : null,
      fecha: Date.now(),
    };
    const d = leerDatos();
    d[disp] = d[disp] || {};
    const reg = (d[disp][esquema.id] = d[disp][esquema.id] || { intentos: 0, valoracion: 0 });
    reg.intentos++;
    reg.ultima = r;
    if (r.t != null && (reg.mejorT == null || r.t < reg.mejorT)) reg.mejorT = r.t;
    if (reg.mejorP == null || r.puesto < reg.mejorP) reg.mejorP = r.puesto;
    reg.mejorPrecision = Math.max(reg.mejorPrecision || 0, r.precision);
    guardarDatos(d);
    registroActual = { disp, id: esquema.id };

    $('#rEsquema').textContent = `${esquema.n} · ${esquema.nombre} · ${NOMBRE_DISP[disp]}`;
    $('#rTitulo').textContent = g.abandono ? 'Tiempo agotado' : `Meta · ${r.puesto}.º de 6`;
    const datos = [
      ['Tiempo', reloj(r.t)],
      ['Mejor vuelta', reloj(r.mejorVuelta)],
      ['Precisión', `${pct(r.precision)} de ${r.disparos}`],
      ['Derribos', r.derribos],
      ['Bidones', `${r.bidones} rotos · ${r.choques} chocados`],
      ['Daño recibido', `${r.dano} · ${r.trompos} trompos`],
      ['Fuera de pista', pct(r.fuera)],
    ];
    $('#rDatos').innerHTML = datos.map(([k, v]) => `<div class="dato"><span>${k}</span><b>${v}</b></div>`).join('');
    $('#rEvaluar').textContent = esquema.evaluar;
    pintarEstrellas(reg.valoracion);
    $('#resultado').hidden = false;
    $('#hud').hidden = true;
    $('#leyenda').hidden = true;
  }
  function pintarEstrellas(n) {
    const caja = $('#rEstrellas');
    caja.innerHTML = '';
    for (let i = 1; i <= 5; i++) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = '★';
      b.setAttribute('aria-label', `${i} de 5`);
      b.className = i <= n ? 'on' : '';
      b.addEventListener('click', () => {
        const d = leerDatos();
        const reg = d[registroActual.disp] && d[registroActual.disp][registroActual.id];
        if (reg) {
          reg.valoracion = i;
          guardarDatos(d);
        }
        pintarEstrellas(i);
      });
      caja.appendChild(b);
    }
  }
  $('#rRepetir').addEventListener('click', () => jugar(esquema.id));
  $('#rMenu').addEventListener('click', volverMenu);

  // ---------- Menú ----------
  function pintarMenu() {
    const d = leerDatos(), disp = dispositivo();
    $('#mDispositivo').textContent = `Detectado: ${NOMBRE_DISP[disp]}`;
    const destacado = location.hash.slice(1);
    $('#tarjetas').innerHTML = Esquemas.lista
      .map((e) => {
        const r = d[disp] && d[disp][e.id];
        const marca = r
          ? `Mejor: ${reloj(r.mejorT)} · ${r.mejorP}.º · ${estrellas(r.valoracion)} · ${r.intentos} ${r.intentos === 1 ? 'intento' : 'intentos'}`
          : `Sin intentos en ${NOMBRE_DISP[disp].toLowerCase()}`;
        return `<article class="tarjeta${destacado === e.id ? ' destacada' : ''}" id="t-${e.id}">
          <div class="num">${e.n}</div>
          <h2>${e.nombre}</h2>
          <p class="lema">${e.lema}</p>
          <div class="cols">
            <div class="${disp === 'escritorio' ? 'activo' : ''}"><h3>Escritorio</h3><ul>${e.escritorio.map((x) => `<li>${x}</li>`).join('')}</ul></div>
            <div class="${disp === 'tactil' ? 'activo' : ''}"><h3>Móvil</h3><ul>${e.movil.map((x) => `<li>${x}</li>`).join('')}</ul></div>
          </div>
          <p class="prueba"><b>Qué evaluar:</b> ${e.evaluar}</p>
          <div class="pie"><span class="marca">${marca}</span><button class="btn primario" type="button" data-jugar="${e.id}">Jugar</button></div>
        </article>`;
      })
      .join('');
    const filas = [];
    for (const k of ['tactil', 'escritorio']) {
      for (const e of Esquemas.lista) {
        const r = d[k] && d[k][e.id];
        filas.push(
          r
            ? `<tr><td>${NOMBRE_DISP[k]}</td><td>${e.n} · ${e.nombre}</td><td>${reloj(r.mejorT)}</td><td>${r.mejorP}.º</td><td>${pct(r.mejorPrecision || 0)}</td><td>${estrellas(r.valoracion)}</td><td>${r.intentos}</td></tr>`
            : `<tr><td>${NOMBRE_DISP[k]}</td><td>${e.n} · ${e.nombre}</td><td class="vacio" colspan="5">sin probar</td></tr>`,
        );
      }
    }
    $('#tabla').innerHTML = `<table><thead><tr><th>Dispositivo</th><th>Esquema</th><th>Mejor tiempo</th><th>Mejor puesto</th><th>Precisión</th><th>Valoración</th><th>Intentos</th></tr></thead><tbody>${filas.join('')}</tbody></table>`;
  }
  $('#tarjetas').addEventListener('click', (e) => {
    const b = e.target.closest('[data-jugar]');
    if (b) jugar(b.dataset.jugar);
  });

  function resumenTexto() {
    const d = leerDatos();
    const lineas = ['Codemageddon · Pruebas de control (Claude)'];
    for (const k of ['tactil', 'escritorio']) {
      lineas.push('', NOMBRE_DISP[k]);
      for (const e of Esquemas.lista) {
        const r = d[k] && d[k][e.id];
        lineas.push(
          r
            ? `${e.n} ${e.nombre}: mejor ${reloj(r.mejorT)}, ${r.mejorP}.º, precisión ${pct(r.mejorPrecision || 0)}, valoración ${r.valoracion || '-'}/5, ${r.intentos} intentos`
            : `${e.n} ${e.nombre}: sin probar`,
        );
      }
    }
    return lineas.join('\n');
  }
  $('#bCopiar').addEventListener('click', async () => {
    const b = $('#bCopiar');
    try {
      await navigator.clipboard.writeText(resumenTexto());
      b.textContent = 'Copiado';
    } catch {
      b.textContent = 'No se pudo copiar';
    }
    setTimeout(() => (b.textContent = 'Copiar resultados'), 1600);
  });
  const raiz = document.documentElement;
  if (raiz.requestFullscreen) {
    $('#bPantalla').hidden = false;
    $('#bPantalla').addEventListener('click', async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else {
          await raiz.requestFullscreen({ navigationUI: 'hide' });
          if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {});
        }
      } catch {}
    });
  }

  // ---------- HUD y avisos ----------
  const H_ = {
    pos: $('#hPos'), vuelta: $('#hVuelta'), tiempo: $('#hTiempo'), vel: $('#hVel'),
    calor: $('#hCalor'), turbo: $('#hTurbo'), chasis: $('#hChasis'), bCalor: $('#bCalor'), bChasis: $('#bChasis'), cuenta: $('#cuenta'),
  };
  let hudPrevio = {};
  function poner(k, v) {
    if (hudPrevio[k] !== v) {
      hudPrevio[k] = v;
      H_[k].textContent = v;
    }
  }
  function barra(k, v) {
    v = Math.round(Math.max(0, Math.min(1, v)) * 100) / 100;
    if (hudPrevio[k] !== v) {
      hudPrevio[k] = v;
      H_[k].style.transform = `scaleX(${v})`;
    }
  }
  function clase(el, c, on) {
    const k = `${c}${el.id}`;
    if (hudPrevio[k] !== on) {
      hudPrevio[k] = on;
      el.classList.toggle(c, on);
    }
  }
  function hud() {
    const J = g.jugador;
    poner('pos', `${g.puesto}/6`);
    poner('vuelta', `${Math.min(Motor.VUELTAS, Math.max(1, J.vuelta))}/${Motor.VUELTAS}`);
    poner('tiempo', reloj(g.t));
    poner('vel', String(Math.round(Math.hypot(J.vx, J.vy) * 0.36)));
    barra('calor', J.calor / 100);
    barra('turbo', J.turbo / 100);
    barra('chasis', J.hp / J.hpMax);
    clase(H_.bCalor, 'alerta', J.sobrecalor);
    clase(H_.bChasis, 'bajo', J.hp < J.hpMax * 0.35);
    const enCuenta = g.estado === 'cuenta';
    if (H_.cuenta.hidden === enCuenta) H_.cuenta.hidden = !enCuenta;
    if (enCuenta) poner('cuenta', String(Math.max(1, Math.ceil(g.cuenta - 0.2))));
  }
  function aviso(texto, tipo = '') {
    const caja = $('#avisos');
    const d = document.createElement('div');
    d.className = `aviso ${tipo}`;
    d.textContent = texto;
    caja.appendChild(d);
    while (caja.children.length > 3) caja.firstChild.remove();
    setTimeout(() => d.remove(), 1300);
  }
  const vibrar = (p) => {
    if (entrada.tactil && navigator.vibrate) {
      try {
        navigator.vibrate(p);
      } catch {}
    }
  };
  function eventos() {
    for (const e of g.eventos) {
      if (e.tipo === 'salida') aviso('¡YA!', 'ok');
      else if (e.tipo === 'vuelta') aviso(e.n === Motor.VUELTAS ? 'ÚLTIMA VUELTA' : `VUELTA ${e.n}/${Motor.VUELTAS}`);
      else if (e.tipo === 'derribo') {
        aviso(`DERRIBO · ${e.nombre}`, 'naranja');
        vibrar(30);
      } else if (e.tipo === 'sobrecalor') {
        aviso('SOBRECALENTADO', 'rojo');
        vibrar([20, 40, 20]);
      } else if (e.tipo === 'choque') {
        aviso('BIDÓN', 'rojo');
        vibrar(60);
      } else if (e.tipo === 'trompo') aviso('TROMPO', 'rojo');
      else if (e.tipo === 'golpe') vibrar(18);
      else if (e.tipo === 'meta') aviso(e.abandono ? 'TIEMPO AGOTADO' : `META · ${e.puesto}.º`, 'ok');
    }
    g.eventos.length = 0;
  }

  // ---------- Bucle ----------
  const NADA = { acelerar: 0, girar: 0 };
  const CAMARA_DEMO = { camara: 'persecucion', lejos: 1.2 };
  let vista = NADA;
  function bucle(ahora) {
    requestAnimationFrame(bucle);
    cuadro(ahora);
  }
  function cuadro(ahora) {
    let dt = (ahora - ultimo) / 1000;
    ultimo = ahora;
    if (!(dt > 0)) dt = PASO;
    if (dt > 0.1) dt = 0.1;
    if (modo !== 'pausa') {
      let ent = NADA;
      if (g.demo) {
        const J = g.jugador, o = Motor.buscarObjetivo(g, J, J.h, 0.5, 700);
        ent = { autopiloto: { carril: Math.sin(g.reloj * 0.4) * 60, ritmo: 0.95 }, acelerar: 1, apuntar: o ? Motor.anguloGuiado(J, o) : null, disparar: !!o && J.calor < 80 };
      } else if (modo === 'juego' && g.estado !== 'fin') ent = esquema.leer(api, dt);
      acum += dt;
      let n = 0;
      while (acum >= PASO && n < 6) {
        Motor.paso(g, ent, PASO);
        acum -= PASO;
        n++;
      }
      if (n >= 6) acum = 0;
      vista = ent;
      if (g.demo) {
        g.eventos.length = 0;
        if (g.estado === 'fin') demo();
      } else {
        eventos();
        if (g.estado === 'fin' && modo === 'juego') {
          g.finT -= dt;
          if (g.finT <= 0) resultado();
        }
      }
    }
    Motor.camara(g, cam, g.demo ? CAMARA_DEMO : esquema, W, H, dt);
    Motor.dibujar(ctx, g, cam, W, H, DPR, vista, margen, { minimapa: !g.demo });
    if (!g.demo && modo !== 'resultado') hud();
    entrada.pulsadas.clear();
    entrada.gestos.length = 0;
    entrada.raton.rueda = 0;
    for (const p of entrada.punteros.values()) p.nuevo = false;
  }

  addEventListener('resize', redimensionar);
  addEventListener('orientationchange', () => setTimeout(redimensionar, 250));
  redimensionar();
  demo();
  pintarMenu();
  const marcada = document.getElementById(`t-${location.hash.slice(1)}`);
  if (marcada) marcada.scrollIntoView({ block: 'center' });
  requestAnimationFrame(bucle);

  // Acceso para pruebas desde la consola.
  // avanzar(s) simula s segundos a 60 fps sin depender de requestAnimationFrame.
  window.__pruebas = {
    api, entrada, jugar, volverMenu,
    get g() { return g; },
    get modo() { return modo; },
    avanzar(s) {
      for (let i = 0; i < Math.round(s * 60); i++) cuadro(ultimo + 1000 / 60);
    },
  };
})();
