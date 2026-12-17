/* Codemageddon · Pruebas de control (Claude)
   Cinco esquemas de control para correr y disparar. Cada uno define:
   - textos para el menú (escritorio, móvil y qué evaluar),
   - montar(api): crea sus controles táctiles en api.capa,
   - leer(api, dt): convierte teclado, ratón, mando y toques en una intención para el motor,
   - desmontar(api): limpia lo que haya registrado. */
'use strict';

const Esquemas = (() => {
  const { clamp, ang } = Motor;

  function nodo(capa, clase, html, estilo) {
    const d = document.createElement('div');
    d.className = clase;
    d.innerHTML = html;
    if (estilo) Object.assign(d.style, estilo);
    capa.appendChild(d);
    return d;
  }
  function botonUI(padre, texto, alPulsar) {
    const b = document.createElement('button');
    b.className = 'ui mini';
    b.type = 'button';
    b.textContent = texto;
    b.addEventListener('click', alPulsar);
    padre.appendChild(b);
    return b;
  }
  function marcar(el, on) {
    if (el._on !== on) {
      el._on = on;
      el.classList.toggle('on', on);
    }
  }
  const suave = (a, b, vel, dt) => a + clamp(b - a, -vel * dt, vel * dt);
  const pulsado = (api, el, margen) => {
    for (const p of api.entrada.punteros.values()) if (api.dentro(p, el, margen)) return true;
    return false;
  };
  const deslizArriba = (gestos) => gestos.some((g) => g.dy < -60 && -g.dy > Math.abs(g.dx) * 1.3 && g.dt < 500);
  const boton = (m, i) => !!(m.buttons[i] && m.buttons[i].pressed);
  const valor = (m, i) => (m.buttons[i] ? m.buttons[i].value : 0);
  const SL = 'var(--si-l)', SR = 'var(--si-r)', SB = 'var(--si-b)', ST = 'var(--si-t)';
  const k = (t) => `<kbd>${t}</kbd>`;

  // 1 · Arcade clásico -------------------------------------------------------
  const clasico = {
    id: 'clasico',
    n: 1,
    nombre: 'Arcade clásico',
    camara: 'persecucion',
    lema: 'Botones fijos y cámara detrás del carro. Es la referencia: todo es manual y solo hay un leve imán de puntería al frente.',
    escritorio: [
      `${k('W')}/${k('↑')} gas · ${k('S')}/${k('↓')} freno y reversa`,
      `${k('A')} ${k('D')} o ${k('←')} ${k('→')} girar`,
      `${k('Espacio')} o ${k('J')} disparar al frente · ${k('Shift')} o ${k('K')} turbo`,
      'Mando: stick o cruceta, RT gas, LT freno, A/RB fuego, B/LB turbo',
    ],
    movil: [
      '◀ ▶ abajo a la izquierda',
      'GAS, FRENO, FUEGO y TURBO a la derecha',
      'Desliza el pulgar de un botón a otro sin levantarlo',
      'En la unión de GAS y FUEGO se pulsan los dos',
    ],
    evaluar: '¿Puedes acelerar y disparar a la vez con el pulgar derecho? ¿Cuántas pulsaciones fallas al cambiar de botón?',
    leyenda: 'W/↑ gas · S/↓ freno · A D girar · Espacio disparar · Shift turbo · Esc pausa',
    montar(api) {
      const c = api.capa;
      this.b = {
        izq: nodo(c, 'tb solo-tactil flecha b-izq', '◀'),
        der: nodo(c, 'tb solo-tactil flecha b-der', '▶'),
        fuego: nodo(c, 'tb solo-tactil fuego b-fuego', 'FUEGO'),
        gas: nodo(c, 'tb solo-tactil gas b-gas', 'GAS'),
        freno: nodo(c, 'tb solo-tactil b-freno', 'FRENO'),
        turbo: nodo(c, 'tb solo-tactil turbo b-turbo', 'TURBO'),
      };
      this.giro = 0;
    },
    leer(api, dt) {
      const b = this.b;
      const t = {};
      for (const nombre in b) {
        t[nombre] = pulsado(api, b[nombre], 6);
        marcar(b[nombre], t[nombre]);
      }
      const objetivo = (api.tecla('KeyD', 'ArrowRight') || t.der ? 1 : 0) - (api.tecla('KeyA', 'ArrowLeft') || t.izq ? 1 : 0);
      let acelerar = (api.tecla('KeyW', 'ArrowUp') || t.gas ? 1 : 0) - (api.tecla('KeyS', 'ArrowDown') || t.freno ? 1 : 0);
      let disparar = t.fuego || api.tecla('Space', 'KeyJ');
      let turbo = t.turbo || api.tecla('ShiftLeft', 'ShiftRight', 'KeyK');
      this.giro = suave(this.giro, objetivo, objetivo ? 7 : 11, dt);
      let girar = this.giro;
      const m = api.mando();
      if (m) {
        const ax = m.axes[0] || 0;
        if (Math.abs(ax) > 0.12) girar = ax;
        if (boton(m, 14)) girar = -1;
        if (boton(m, 15)) girar = 1;
        const rt = valor(m, 7), lt = valor(m, 6);
        if (rt > 0.05 || lt > 0.05) acelerar = rt - lt;
        if (boton(m, 0) || boton(m, 5)) disparar = true;
        if (boton(m, 1) || boton(m, 4) || boton(m, 2)) turbo = true;
      }
      return { acelerar, girar, disparar, turbo, asistencia: api.tactil ? 0.17 : 0.1 };
    },
    desmontar() {},
  };

  // 2 · Doble stick ----------------------------------------------------------
  const doble = {
    id: 'doble',
    n: 2,
    nombre: 'Doble stick',
    camara: 'fija',
    lejos: 1.1,
    lema: 'Conduces hacia donde apunta un stick y disparas con el otro. La torreta gira libre y la cámara no rota: el norte siempre queda arriba.',
    escritorio: [
      `${k('W')}${k('A')}${k('S')}${k('D')} dirección en pantalla (${k('W')} = arriba)`,
      `El ratón apunta · clic izquierdo o ${k('Espacio')} dispara`,
      `${k('Shift')} turbo`,
      'Mando: stick izquierdo conduce, derecho apunta y dispara al inclinarlo, RT dispara, LB/A turbo',
    ],
    movil: [
      'Toca la mitad izquierda: aparece el stick de conducción donde pongas el dedo',
      'Mitad derecha: stick de puntería, dispara al inclinarlo',
      'Doble toque y mantén a la izquierda: turbo (o pulsa TURBO)',
      'Si arrastras más allá del borde, el stick sigue al dedo',
    ],
    evaluar: '¿Se entiende conducir en dirección absoluta cuando la pista gira? ¿Apuntar libre compensa frente a disparar al frente?',
    leyenda: 'WASD mover (absoluto) · Ratón apuntar · Clic disparar · Shift turbo · Esc pausa',
    montar(api) {
      const c = api.capa;
      this.R = 62;
      this.st = { mov: null, apu: null };
      this.soltadoT = -1;
      this.turboFijo = false;
      this.apunte = null;
      this.ui = {
        zonaMov: nodo(c, 'zona-hint solo-tactil', 'MOVER<small>toca y arrastra</small>', { left: `calc(26px + ${SL})`, bottom: `calc(30px + ${SB})` }),
        zonaApu: nodo(c, 'zona-hint solo-tactil der', 'APUNTAR + FUEGO<small>arrastra para disparar</small>', { right: `calc(26px + ${SR})`, bottom: `calc(30px + ${SB})` }),
        mov: nodo(c, 'stick solo-tactil', '<i></i>'),
        apu: nodo(c, 'stick apu solo-tactil', '<i></i>'),
        turbo: nodo(c, 'tb solo-tactil turbo', 'TURBO', { right: `calc(14px + ${SR})`, top: 'calc(50% - 30px)', width: '76px', height: '60px' }),
      };
    },
    pintar(el, v) {
      el.style.opacity = v ? 1 : 0;
      if (!v) return;
      el.style.transform = `translate(${v.s.x0 - 70}px, ${v.s.y0 - 70}px)`;
      el.firstChild.style.transform = `translate(${v.dx}px, ${v.dy}px)`;
    },
    leer(api, dt) {
      const E = api.entrada, j = api.j, R = this.R, ahora = performance.now();
      for (const p of E.punteros.values()) {
        if (!p.nuevo || p.tipo === 'mouse') continue;
        if (api.dentro(p, this.ui.turbo, 10)) {
          this.turboFijo = !this.turboFijo;
          continue;
        }
        const lado = p.x0 < api.w / 2 ? 'mov' : 'apu';
        if (!this.st[lado]) this.st[lado] = { id: p.id, x0: p.x0, y0: p.y0, turbo: lado === 'mov' && ahora - this.soltadoT < 320 };
      }
      const vec = (lado) => {
        const s = this.st[lado];
        if (!s) return null;
        const p = E.punteros.get(s.id);
        if (!p) {
          if (lado === 'mov') this.soltadoT = ahora;
          this.st[lado] = null;
          return null;
        }
        let dx = p.x - s.x0, dy = p.y - s.y0;
        const d = Math.hypot(dx, dy);
        if (d > R) {
          s.x0 = p.x - (dx / d) * R;
          s.y0 = p.y - (dy / d) * R;
          dx = (dx / d) * R;
          dy = (dy / d) * R;
        }
        return { dx, dy, m: Math.min(1, d / R), a: Math.atan2(dy, dx), s };
      };
      const mov = vec('mov'), apu = vec('apu');
      this.pintar(this.ui.mov, mov);
      this.pintar(this.ui.apu, apu);
      this.ui.zonaMov.style.opacity = mov ? 0 : 1;
      this.ui.zonaApu.style.opacity = apu ? 0 : 1;

      let dir = null, fuerza = 0, apuntar = null, disparar = false, turbo = false;
      if (mov && mov.m > 0.18) {
        dir = mov.a;
        fuerza = mov.m;
      }
      const kx = (api.tecla('KeyD', 'ArrowRight') ? 1 : 0) - (api.tecla('KeyA', 'ArrowLeft') ? 1 : 0);
      const ky = (api.tecla('KeyS', 'ArrowDown') ? 1 : 0) - (api.tecla('KeyW', 'ArrowUp') ? 1 : 0);
      if (kx || ky) {
        dir = Math.atan2(ky, kx);
        fuerza = 1;
      }
      const m = api.mando();
      if (m) {
        const lx = m.axes[0] || 0, ly = m.axes[1] || 0, rx = m.axes[2] || 0, ry = m.axes[3] || 0;
        if (Math.hypot(lx, ly) > 0.2) {
          dir = Math.atan2(ly, lx);
          fuerza = Math.min(1, Math.hypot(lx, ly));
        }
        const rm = Math.hypot(rx, ry);
        if (rm > 0.25) {
          apuntar = Math.atan2(ry, rx);
          disparar = rm > 0.55;
        }
        if (valor(m, 7) > 0.3) disparar = true;
        if (boton(m, 4) || boton(m, 0)) turbo = true;
      }
      if (!api.tactil && E.raton.visto) {
        const w = api.aMundo(E.raton.x, E.raton.y);
        apuntar = Math.atan2(w.y - j.y, w.x - j.x);
        if (E.raton.botones & 1) disparar = true;
      }
      if (api.tecla('Space')) disparar = true;
      if (apu && apu.m > 0.2) {
        apuntar = apu.a;
        disparar = apu.m > 0.4;
      }
      if (apuntar != null) this.apunte = apuntar;
      if (api.tecla('ShiftLeft', 'ShiftRight')) turbo = true;
      if (mov && mov.s.turbo) turbo = true;
      if (this.turboFijo) {
        turbo = true;
        if (j.turbo <= 0.5) this.turboFijo = false;
      }
      marcar(this.ui.turbo, turbo && j.turboOn);

      let acelerar = 0, girar = 0;
      if (dir != null) {
        const dif = ang(dir - j.h);
        girar = clamp(dif * 2.2, -1, 1);
        acelerar = fuerza * (Math.abs(dif) > 2.2 ? 0.35 : 1);
      }
      if (apuntar == null && this.apunte != null && !api.tactil) apuntar = this.apunte;
      return { acelerar, girar, disparar, apuntar, turbo, asistencia: api.tactil ? 0.12 : 0.05, linea: true };
    },
    desmontar() {},
  };

  // 3 · Un pulgar ------------------------------------------------------------
  const pulgar = {
    id: 'pulgar',
    n: 3,
    nombre: 'Un pulgar',
    camara: 'persecucion',
    lema: 'El carro acelera solo y la torreta fija y dispara sola al objetivo más cercano que tenga delante. Tú eliges la trazada y cuándo frenar.',
    escritorio: [
      `${k('A')} ${k('D')} o ${k('←')} ${k('→')} girar`,
      `${k('S')}/${k('↓')} frenar · si a la vez giras, derrapas`,
      `Mantén ${k('Espacio')} o ${k('W')} para el turbo`,
      'También vale mantener el clic en la mitad izquierda o derecha',
    ],
    movil: [
      'Mantén la mitad izquierda o derecha de la pantalla para girar',
      'Las dos mitades a la vez: freno',
      'Desliza hacia arriba: turbo',
      'El disparo es automático y se detiene antes de sobrecalentarse',
    ],
    evaluar: '¿Sientes que juegas tú o que juega la máquina? ¿Elegir la trazada basta para que la carrera sea interesante?',
    leyenda: '← → girar · ↓ frenar (con giro, derrape) · Espacio turbo · disparo automático · Esc pausa',
    montar(api) {
      const c = api.capa;
      this.ui = {
        izq: nodo(c, 'mitad izq solo-tactil', '<span>◀</span><small>MANTÉN PARA GIRAR</small>'),
        der: nodo(c, 'mitad der solo-tactil', '<span>▶</span><small>MANTÉN PARA GIRAR</small>'),
        ayuda: nodo(c, 'ayuda-centro solo-tactil', 'las dos mitades = freno · desliza ↑ = turbo'),
      };
      this.giro = 0;
      this.lock = null;
      this.turboT = 0;
    },
    leer(api, dt) {
      const E = api.entrada, j = api.j;
      let izq = false, der = false;
      for (const p of E.punteros.values()) {
        if (p.x < api.w / 2) izq = true;
        else der = true;
      }
      marcar(this.ui.izq, izq);
      marcar(this.ui.der, der);
      const ambos = izq && der;
      const freno = ambos || api.tecla('KeyS', 'ArrowDown');
      const objetivo = ambos ? 0 : (der || api.tecla('KeyD', 'ArrowRight') ? 1 : 0) - (izq || api.tecla('KeyA', 'ArrowLeft') ? 1 : 0);
      this.giro = suave(this.giro, objetivo, objetivo ? 5 : 9, dt);
      if (deslizArriba(E.gestos)) this.turboT = 1.8;
      if (api.tecla('Space', 'KeyW', 'ArrowUp')) this.turboT = Math.max(this.turboT, 0.1);
      this.turboT -= dt;
      if (this.lock && !api.valido(this.lock, 0.85, 900)) this.lock = null;
      if (!this.lock) this.lock = api.buscar(j.h, 0.55, 780);
      let apuntar = null, disparar = false;
      if (this.lock) {
        apuntar = api.anguloA(this.lock);
        disparar = j.calor < 82 && !j.sobrecalor;
      }
      return {
        acelerar: freno ? -0.75 : 1,
        girar: this.giro,
        derrape: freno && Math.abs(this.giro) > 0.25,
        turbo: this.turboT > 0 && !freno,
        disparar,
        apuntar,
        objetivo: this.lock,
      };
    },
    desmontar() {},
  };

  // 4 · Volante --------------------------------------------------------------
  const volante = {
    id: 'volante',
    n: 4,
    nombre: 'Volante',
    camara: 'persecucion',
    lema: 'Gas automático. En el teléfono giras inclinándolo como un volante; en escritorio, el ratón es el volante según su posición horizontal.',
    escritorio: [
      'Mueve el ratón a la izquierda o derecha del centro para girar',
      `Clic izquierdo o ${k('Espacio')} dispara · clic derecho o ${k('S')} frena`,
      `${k('Shift')}, ${k('W')} o la rueda hacia arriba: turbo`,
    ],
    movil: [
      'Sostén el teléfono algo inclinado y gíralo como un volante',
      '⟲ recalibra el centro · ⇄ invierte la dirección',
      'Mantén la mitad derecha para disparar · FRENO abajo a la izquierda',
      'Desliza hacia arriba: turbo · sin sensor, arrastra en la mitad izquierda',
    ],
    evaluar: '¿El sensor responde rápido y sin temblores? ¿Mover el teléfono te hace perder de vista la carrera?',
    leyenda: 'Ratón izq./der. = volante · Clic disparar · Clic der. frenar · Shift o rueda turbo · Esc pausa',
    permiso() {
      // iOS solo concede el sensor desde un gesto del usuario: el menú llama a esto al pulsar Jugar.
      const DM = window.DeviceMotionEvent;
      if (DM && typeof DM.requestPermission === 'function') {
        this.permiso_ = 'pendiente';
        DM.requestPermission()
          .then((r) => { this.permiso_ = r; })
          .catch(() => { this.permiso_ = 'denied'; });
      }
    },
    montar(api) {
      try {
        this.signo = Number(localStorage.getItem('claude-volante-signo')) || 1;
      } catch {
        this.signo = 1;
      }
      this.angulo = null;
      this.neutro = null;
      this.recibido = false;
      this.plano = false;
      this.turboT = 0;
      this.alMovimiento = (e) => {
        const a = e.accelerationIncludingGravity;
        if (!a || a.x == null || a.y == null) return;
        // Ángulo de la gravedad en el plano de la pantalla: es el giro del volante.
        // Al restar el centro calibrado no importan la orientación ni el signo de cada plataforma.
        if (Math.hypot(a.x, a.y) < 2.5) {
          this.plano = true;
          return;
        }
        this.plano = false;
        const v = Math.atan2(a.x, a.y);
        this.angulo = this.angulo == null ? v : ang(this.angulo + ang(v - this.angulo) * 0.35);
        if (this.neutro == null) this.neutro = this.angulo;
        this.recibido = true;
      };
      this.alGirar = () => { this.neutro = null; };
      addEventListener('devicemotion', this.alMovimiento);
      addEventListener('orientationchange', this.alGirar);
      if (screen.orientation && screen.orientation.addEventListener) screen.orientation.addEventListener('change', this.alGirar);

      const c = api.capa;
      this.ui = {
        rueda: nodo(c, 'volante', '<i></i><b></b>'),
        riel: nodo(c, 'riel solo-escritorio', '<i></i>'),
        freno: nodo(c, 'tb solo-tactil', 'FRENO', { left: `calc(14px + ${SL})`, bottom: `calc(16px + ${SB})`, width: '104px', height: '80px' }),
        fuego: nodo(c, 'zona-hint solo-tactil der', 'MANTÉN AQUÍ<small>para disparar</small>', { right: `calc(26px + ${SR})`, bottom: `calc(30px + ${SB})` }),
        panel: nodo(c, 'sensor solo-tactil', '<span></span>', { left: `calc(10px + ${SL})`, top: `calc(122px + ${ST})` }),
      };
      this.ui.estado = this.ui.panel.firstChild;
      botonUI(this.ui.panel, '⟲ centro', () => { this.neutro = this.angulo; });
      botonUI(this.ui.panel, '⇄ invertir', () => {
        this.signo *= -1;
        try { localStorage.setItem('claude-volante-signo', String(this.signo)); } catch {}
      });
    },
    leer(api, dt) {
      const E = api.entrada;
      let girar = 0, disparar = false, freno = false;
      if (deslizArriba(E.gestos)) this.turboT = 1.8;
      if (api.tactil) {
        const sensor = this.recibido && !this.plano;
        let arrastre = null;
        for (const p of E.punteros.values()) {
          if (api.dentro(p, this.ui.freno, 8)) {
            freno = true;
            continue;
          }
          if (p.x0 >= api.w * 0.5) disparar = true;
          else if (!sensor) arrastre = clamp((p.x - p.x0) / 80, -1, 1);
        }
        if (sensor) {
          const grados = (-ang(this.angulo - this.neutro) * this.signo * 180) / Math.PI;
          girar = Math.abs(grados) < 2.5 ? 0 : clamp((grados - Math.sign(grados) * 2.5) / 22, -1, 1);
        } else if (arrastre != null) girar = arrastre;
        const texto = sensor
          ? 'Sensor activo'
          : this.permiso_ === 'denied'
            ? 'Sensor denegado: arrastra a la izquierda'
            : this.plano
              ? 'Inclina el teléfono hacia ti'
              : 'Sin sensor: arrastra a la izquierda';
        if (this.ui.estado.textContent !== texto) this.ui.estado.textContent = texto;
      } else {
        const r = E.raton;
        if (r.visto) {
          const d = (r.x - api.w / 2) / (api.w * 0.28);
          girar = Math.abs(d) < 0.04 ? 0 : clamp(d - Math.sign(d) * 0.04, -1, 1);
          this.ui.riel.firstChild.style.left = `${clamp(50 + d * 50, 0, 100)}%`;
        }
        disparar = !!(r.botones & 1) || api.tecla('Space');
        freno = !!(r.botones & 2) || api.tecla('KeyS', 'ArrowDown');
        if (r.rueda < -20) this.turboT = 1.6;
        if (api.tecla('ShiftLeft', 'ShiftRight', 'KeyW', 'ArrowUp')) this.turboT = Math.max(this.turboT, 0.1);
      }
      this.turboT -= dt;
      marcar(this.ui.freno, freno);
      this.ui.rueda.style.transform = `translateX(-50%) rotate(${(girar * 120).toFixed(1)}deg)`;
      return { acelerar: freno ? -0.8 : 1, girar, disparar, turbo: this.turboT > 0 && !freno, asistencia: api.tactil ? 0.17 : 0.1 };
    },
    desmontar() {
      removeEventListener('devicemotion', this.alMovimiento);
      removeEventListener('orientationchange', this.alGirar);
      if (screen.orientation && screen.orientation.removeEventListener) screen.orientation.removeEventListener('change', this.alGirar);
    },
  };

  // 5 · Copiloto artillero ---------------------------------------------------
  const copiloto = {
    id: 'copiloto',
    n: 5,
    nombre: 'Copiloto artillero',
    camara: 'persecucion',
    lejos: 1.12,
    lema: 'Un piloto automático conduce por tres carriles. Tú cambias de carril, decides turbo y frenada y eliges a quién disparar. Es el esquema más cercano a un autobattler.',
    escritorio: [
      `${k('A')} ${k('D')} o ${k('←')} ${k('→')} cambiar de carril`,
      `${k('W')} turbo · ${k('S')} frenar`,
      'El ratón apunta; mantén el clic para disparar hacia el cursor',
      `Clic sobre un rival o un bidón lo fija · ${k('Espacio')} fija el más cercano · clic derecho lo suelta`,
    ],
    movil: [
      'Franja izquierda: desliza ← → para cambiar de carril',
      'En la franja, desliza ↑ para turbo y ↓ para frenar',
      'Toca un rival o un bidón para fijarlo: la torreta dispara sola',
      'Mantén el dedo sobre la pista para disparar hacia ese punto',
    ],
    evaluar: '¿Es divertido no conducir? ¿Los bidones te obligan a elegir carril a tiempo? ¿Puedes fijar objetivos con el dedo a esta velocidad?',
    leyenda: 'A D carril · W turbo · S frenar · Ratón apuntar · Clic disparar o fijar · Espacio fijar · Esc pausa',
    montar(api) {
      const c = api.capa;
      this.carril = 0;
      this.lat = 0;
      this.lock = null;
      this.turboT = 0;
      this.frenoT = 0;
      this.ui = {
        franja: nodo(c, 'franja solo-tactil', '<span>⇆</span><small>desliza para cambiar de carril<br>↑ turbo · ↓ freno</small>'),
        carriles: nodo(c, 'carriles', '<i></i><i></i><i></i>'),
        ayuda: nodo(c, 'zona-hint solo-tactil der', 'TOCA UN RIVAL PARA FIJARLO<small>o mantén el dedo para disparar</small>', { right: `calc(26px + ${SR})`, bottom: `calc(30px + ${SB})` }),
      };
    },
    cambiar(d) {
      this.carril = clamp(this.carril + d, -1, 1);
    },
    leer(api, dt) {
      const E = api.entrada, j = api.j, w = api.w;
      const enFranja = (x) => api.tactil && x < w * 0.36;
      let enUso = false;
      for (const p of E.punteros.values()) {
        if (!enFranja(p.x0)) continue;
        enUso = true;
        if (!p.ref) p.ref = { x: p.x0, y: p.y0 };
        const dx = p.x - p.ref.x, dy = p.y - p.ref.y;
        if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy)) {
          this.cambiar(Math.sign(dx));
          p.ref = { x: p.x, y: p.y };
        } else if (Math.abs(dy) > 42) {
          if (dy < 0) this.turboT = 1.8;
          else this.frenoT = 0.7;
          p.ref = { x: p.x, y: p.y };
        }
      }
      marcar(this.ui.franja, enUso);
      if (api.pulso('KeyA', 'ArrowLeft')) this.cambiar(-1);
      if (api.pulso('KeyD', 'ArrowRight')) this.cambiar(1);

      let fuegoA = null, mira = null;
      for (const p of E.punteros.values()) {
        if (enFranja(p.x0)) continue;
        if (p.tipo === 'mouse' && !(E.raton.botones & 1)) continue;
        if (p.nuevo) {
          const o = api.tocarObjetivo(p.x, p.y, api.tactil ? 64 : 40);
          if (o) {
            this.lock = o;
            p.fijo = true;
          }
        }
        if (p.fijo) continue;
        const wp = api.aMundo(p.x, p.y);
        fuegoA = Math.atan2(wp.y - j.y, wp.x - j.x);
        mira = { x: p.x, y: p.y };
      }
      if (api.pulso('Space', 'KeyF')) this.lock = api.buscar(j.h, Math.PI, 900);
      if (E.raton.botones & 2) this.lock = null;
      if (this.lock && !api.valido(this.lock, Math.PI, 1100)) this.lock = null;
      let apuntar = fuegoA, disparar = fuegoA != null;
      if (fuegoA == null && this.lock) {
        apuntar = api.anguloA(this.lock);
        disparar = j.calor < 82 && !j.sobrecalor;
      }
      if (apuntar == null && !api.tactil && E.raton.visto) {
        const wp = api.aMundo(E.raton.x, E.raton.y);
        apuntar = Math.atan2(wp.y - j.y, wp.x - j.x);
        mira = { x: E.raton.x, y: E.raton.y };
      }
      if (api.tecla('KeyW', 'ArrowUp')) this.turboT = Math.max(this.turboT, 0.1);
      if (api.tecla('KeyS', 'ArrowDown')) this.frenoT = Math.max(this.frenoT, 0.1);
      this.turboT -= dt;
      this.frenoT -= dt;
      this.lat = suave(this.lat, this.carril * api.g.pista.medio * 0.58, 280, dt);
      const marcas = this.ui.carriles.children;
      for (let i = 0; i < 3; i++) marcar(marcas[i], i - 1 === this.carril);
      return {
        autopiloto: { carril: this.lat, ritmo: 0.93 },
        acelerar: this.frenoT > 0 ? -0.8 : 1,
        turbo: this.turboT > 0 && this.frenoT <= 0,
        disparar,
        apuntar,
        objetivo: this.lock,
        mira,
        asistencia: fuegoA != null ? 0.08 : 0,
        linea: !api.tactil,
      };
    },
    desmontar() {},
  };

  return { lista: [clasico, doble, pulgar, volante, copiloto] };
})();
