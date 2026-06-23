/* =====================================================
   CICLO DE CARNOT — script.js
   Arquitectura:
     1. Clase Particle         → lógica de cada partícula
     2. Clase ParticleSystem   → sistema de partículas por depósito
     3. Clase ArrowParticle    → partícula de flujo de energía (flechas)
     4. Clase Thermodynamics   → cálculos termodinámicos
     5. Clase CarnotRenderer   → todo el renderizado en Canvas
     6. Clase SimulationApp    → controlador principal (UI + bucle)
   ===================================================== */

'use strict';

// ─────────────────────────────────────────────
// 1. CLASE PARTICLE
//    Representa una partícula cinética en un depósito.
//    La velocidad depende de la temperatura: v ∝ √T (distribución Maxwell-Boltzmann simplificada)
// ─────────────────────────────────────────────
class Particle {
  /**
   * @param {number} x     - posición x inicial
   * @param {number} y     - posición y inicial
   * @param {number} speed - rapidez escalar (pixeles/frame)
   * @param {string} color - color RGBA de la partícula
   * @param {number} radius- radio en pixeles
   */
  constructor(x, y, speed, color, radius = 3) {
    this.x = x;
    this.y = y;
    this.radius = radius;
    this.color = color;

    // Ángulo aleatorio inicial
    const angle = Math.random() * Math.PI * 2;
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;

    // Para el rastro visual (trail)
    this.trail = [];
    this.maxTrail = 5;
  }

  /**
   * Actualiza posición y maneja rebotes contra las paredes del depósito.
   * @param {Object} bounds - {x, y, w, h} del depósito en el canvas
   */
  update(bounds) {
    // Guardar rastro
    this.trail.push({ x: this.x, y: this.y });
    if (this.trail.length > this.maxTrail) this.trail.shift();

    this.x += this.vx;
    this.y += this.vy;

    // Rebote horizontal
    const left  = bounds.x + this.radius;
    const right = bounds.x + bounds.w - this.radius;
    if (this.x < left)  { this.x = left;  this.vx *= -1; }
    if (this.x > right) { this.x = right; this.vx *= -1; }

    // Rebote vertical
    const top    = bounds.y + this.radius;
    const bottom = bounds.y + bounds.h - this.radius;
    if (this.y < top)    { this.y = top;    this.vy *= -1; }
    if (this.y > bottom) { this.y = bottom; this.vy *= -1; }
  }

  /**
   * Ajusta la velocidad cuando cambia la temperatura.
   * Se preserva la dirección, solo cambia la magnitud.
   * @param {number} newSpeed - nueva rapidez escalar
   */
  setSpeed(newSpeed) {
    const currentSpeed = Math.sqrt(this.vx ** 2 + this.vy ** 2);
    if (currentSpeed === 0) return;
    const scale = newSpeed / currentSpeed;
    this.vx *= scale;
    this.vy *= scale;
  }

  /**
   * Dibuja la partícula y su rastro en el canvas.
   * @param {CanvasRenderingContext2D} ctx
   */
  draw(ctx) {
    // Rastro difuminado
    for (let i = 0; i < this.trail.length; i++) {
      const alpha = (i / this.trail.length) * 0.25;
      ctx.beginPath();
      ctx.arc(this.trail[i].x, this.trail[i].y, this.radius * 0.6, 0, Math.PI * 2);
      ctx.fillStyle = this.color.replace(')', `, ${alpha})`).replace('rgb', 'rgba');
      ctx.fill();
    }

    // Cuerpo principal
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.fillStyle = this.color;
    ctx.fill();

    // Brillo central
    ctx.beginPath();
    ctx.arc(this.x - this.radius * 0.3, this.y - this.radius * 0.3, this.radius * 0.35, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fill();
  }
}

// ─────────────────────────────────────────────
// 2. CLASE ParticleSystem
//    Gestiona un conjunto de partículas dentro de un depósito.
// ─────────────────────────────────────────────
class ParticleSystem {
  /**
   * @param {number} count        - número de partículas
   * @param {Object} bounds       - {x, y, w, h} del depósito
   * @param {number} temperature  - temperatura en Kelvin
   * @param {string} baseColor    - color base 'rgb(r,g,b)'
   * @param {number} tempRef      - temperatura de referencia (para normalizar velocidad)
   */
  constructor(count, bounds, temperature, baseColor, tempRef = 300) {
    this.count       = count;
    this.bounds      = bounds;
    this.temperature = temperature;
    this.baseColor   = baseColor;
    this.tempRef     = tempRef;
    this.particles   = [];
    this._init();
  }

  /** Calcula la velocidad base a partir de la temperatura. v ∝ √T */
  _speedFromTemp(T) {
    const BASE_SPEED = 1.8;
    return BASE_SPEED * Math.sqrt(T / this.tempRef);
  }

  /** Crea todas las partículas en posiciones aleatorias dentro del depósito. */
  _init() {
    const speed = this._speedFromTemp(this.temperature);
    this.particles = [];
    for (let i = 0; i < this.count; i++) {
      const x = this.bounds.x + this.bounds.w * 0.1 + Math.random() * this.bounds.w * 0.8;
      const y = this.bounds.y + this.bounds.h * 0.1 + Math.random() * this.bounds.h * 0.8;
      // Variación leve de tamaño para más naturalidad
      const r = 2.5 + Math.random() * 1.5;
      this.particles.push(new Particle(x, y, speed, this.baseColor, r));
    }
  }

  /**
   * Actualiza la temperatura y ajusta la velocidad de todas las partículas.
   * @param {number} newTemp - nueva temperatura en Kelvin
   */
  setTemperature(newTemp) {
    this.temperature = newTemp;
    const speed = this._speedFromTemp(newTemp);
    this.particles.forEach(p => p.setSpeed(speed));
  }

  /** Devuelve la velocidad promedio actual de las partículas. */
  get averageSpeed() {
    if (this.particles.length === 0) return 0;
    const total = this.particles.reduce((s, p) => s + Math.sqrt(p.vx ** 2 + p.vy ** 2), 0);
    return total / this.particles.length;
  }

  /** Mueve y dibuja todas las partículas. */
  update(ctx) {
    this.particles.forEach(p => {
      p.update(this.bounds);
      p.draw(ctx);
    });
  }
}

// ─────────────────────────────────────────────
// 3. CLASE ArrowParticle
//    Representa una pequeña partícula que fluye a lo largo de
//    un camino (flujo de calor o trabajo). Crea la ilusión de
//    una flecha animada.
// ─────────────────────────────────────────────
class ArrowParticle {
  /**
   * @param {Object} path   - {x1,y1,x2,y2} segmento de inicio a fin
   * @param {string} color  - color del punto
   * @param {number} speed  - pixeles por frame
   */
  constructor(path, color, speed = 2) {
    this.path  = path;
    this.color = color;
    this.speed = speed;
    // t ∈ [0, 1]: progreso a lo largo del segmento
    this.t = Math.random(); // posición aleatoria inicial para escalonar
    this._computeLength();
  }

  _computeLength() {
    const dx = this.path.x2 - this.path.x1;
    const dy = this.path.y2 - this.path.y1;
    this.length = Math.sqrt(dx * dx + dy * dy);
  }

  update() {
    const dt = this.speed / this.length;
    this.t = (this.t + dt) % 1;
  }

  draw(ctx) {
    const { x1, y1, x2, y2 } = this.path;
    const x = x1 + (x2 - x1) * this.t;
    const y = y1 + (y2 - y1) * this.t;

    ctx.beginPath();
    ctx.arc(x, y, 4, 0, Math.PI * 2);
    ctx.fillStyle = this.color;
    ctx.fill();

    // Halo
    ctx.beginPath();
    ctx.arc(x, y, 7, 0, Math.PI * 2);
    ctx.fillStyle = this.color.replace('rgb', 'rgba').replace(')', ', 0.18)');
    ctx.fill();
  }
}

// ─────────────────────────────────────────────
// 4. CLASE Thermodynamics
//    Encapsula todos los cálculos del ciclo de Carnot.
// ─────────────────────────────────────────────
class Thermodynamics {
  constructor(TH = 400, TL = 250) {
    this.TH = TH;
    this.TL = TL;
  }

  /** Valida que TL < TH */
  isValid() { return this.TL < this.TH && this.TL > 0 && this.TH > 0; }

  /** COP del refrigerador: TL / (TH - TL) */
  get COP_R()  { return this.TL / (this.TH - this.TL); }

  /** COP de la bomba de calor: TH / (TH - TL) */
  get COP_HP() { return this.TH / (this.TH - this.TL); }

  /** Eficiencia de Carnot: 1 - TL/TH */
  get eta()    { return 1 - this.TL / this.TH; }

  /** Diferencia de temperatura */
  get deltaT() { return this.TH - this.TL; }
}

// ─────────────────────────────────────────────
// 5. CLASE CarnotRenderer
//    Dibuja la escena completa en el canvas:
//      - Depósito caliente (arriba)
//      - Depósito frío (abajo)
//      - Sistema Carnot (centro)
//      - Flechas de flujo de energía
//      - Etiquetas QH, QL, W
// ─────────────────────────────────────────────
class CarnotRenderer {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {Thermodynamics}    thermo
   */
  constructor(canvas, thermo) {
    this.canvas = canvas;
    this.ctx    = canvas.getContext('2d');
    this.thermo = thermo;
    this.mode   = 'refrigerator'; // 'refrigerator' | 'heatpump'

    // Dimensiones del canvas (se calculan en resize)
    this.W = 0;
    this.H = 0;

    // Geometría de los bloques
    this.hotBounds    = {};
    this.coldBounds   = {};
    this.centerBounds = {};

    // Sistemas de partículas
    this.hotSystem  = null;
    this.coldSystem = null;

    // Partículas de flujo (flechas animadas)
    this.flowParticles = {
      qh: [],  // calor al foco caliente
      ql: [],  // calor del foco frío
      w:  [],  // trabajo
    };

    // Colores
    this.HOT_COLOR  = 'rgb(255, 120, 50)';
    this.COLD_COLOR = 'rgb(0, 200, 255)';
    this.WORK_COLOR = 'rgb(167, 139, 250)';

    // Contador de tiempo para animaciones
    this.tick = 0;
  }

  /** Ajusta el tamaño del canvas al contenedor y recalcula geometrías. */
  resize() {
    const container = this.canvas.parentElement;
    // El canvas ocupa el espacio disponible menos los labels y la leyenda
    this.W = Math.min(container.clientWidth - 32, 540);
    this.H = Math.min(container.clientHeight - 140, 520);

    this.canvas.width  = this.W;
    this.canvas.height = this.H;

    this._computeGeometry();
    this._rebuildSystems();
    this._rebuildFlowParticles();
  }

  /** Calcula las posiciones y tamaños de los tres bloques. */
  _computeGeometry() {
    const pad   = 20;
    const bW    = this.W - pad * 2;
    const bH    = Math.floor(this.H * 0.24);
    const gap   = Math.floor(this.H * 0.08);
    const cH    = Math.floor(this.H * 0.22);

    // Foco caliente: arriba
    this.hotBounds = {
      x: pad, y: 8,
      w: bW,  h: bH
    };

    // Foco frío: abajo
    this.coldBounds = {
      x: pad, y: this.H - 8 - bH,
      w: bW,  h: bH
    };

    // Sistema Carnot: centro
    const topEdge  = this.hotBounds.y  + bH + gap;
    const botEdge  = this.coldBounds.y - gap;
    const cY       = Math.round((topEdge + botEdge) / 2 - cH / 2);
    const cW       = Math.round(bW * 0.45);
    this.centerBounds = {
      x: Math.round(pad + (bW - cW) / 2),
      y: cY,
      w: cW,
      h: cH
    };
  }

  /** Construye (o reconstruye) los sistemas de partículas. */
  _rebuildSystems() {
    const N = 22; // partículas por depósito
    this.hotSystem  = new ParticleSystem(N, this.hotBounds,  this.thermo.TH, this.HOT_COLOR,  this.thermo.TH);
    this.coldSystem = new ParticleSystem(N, this.coldBounds, this.thermo.TL, this.COLD_COLOR, this.thermo.TH);
  }

  /**
   * Genera las partículas de flujo de energía (flechas animadas).
   * Las rutas dependen del modo: refrigerador o bomba de calor.
   */
  _rebuildFlowParticles() {
    const cx = this.centerBounds.x + this.centerBounds.w / 2;
    const cy = this.centerBounds.y + this.centerBounds.h / 2;

    const hotMidY  = this.hotBounds.y  + this.hotBounds.h;
    const coldMidY = this.coldBounds.y;

    const N_FLOW = 6; // partículas por flujo

    // ─── QH: flecha entre sistema central y foco caliente ───
    // En ambos modos el calor QH va del sistema AL foco caliente (arriba)
    this.flowParticles.qh = Array.from({ length: N_FLOW }, () =>
      new ArrowParticle(
        { x1: cx, y1: cy, x2: cx - 30, y2: hotMidY + 5 },
        this.HOT_COLOR, 2.2
      )
    );

    // ─── QL: flecha entre foco frío y sistema central ───
    // Siempre fluye del foco frío HACIA el sistema
    this.flowParticles.ql = Array.from({ length: N_FLOW }, () =>
      new ArrowParticle(
        { x1: cx + 30, y1: coldMidY - 5, x2: cx, y2: cy },
        this.COLD_COLOR, 2.2
      )
    );

    // ─── W: trabajo (flecha lateral hacia el sistema) ───
    const wX = this.centerBounds.x - 55;
    this.flowParticles.w = Array.from({ length: N_FLOW }, () =>
      new ArrowParticle(
        { x1: wX, y1: cy, x2: this.centerBounds.x, y2: cy },
        this.WORK_COLOR, 1.8
      )
    );
  }

  /**
   * Actualiza la temperatura en los sistemas de partículas.
   * @param {number} TH - temperatura caliente
   * @param {number} TL - temperatura fría
   */
  updateTemperatures(TH, TL) {
    if (this.hotSystem)  this.hotSystem.setTemperature(TH);
    if (this.coldSystem) this.coldSystem.setTemperature(TL);
  }

  /** Cambia el modo (afecta etiquetas y descripciones de flujo). */
  setMode(mode) {
    this.mode = mode;
  }

  // ─── MÉTODOS DE DIBUJO ─────────────────────

  /** Fondo degradado del canvas */
  _drawBackground() {
    const { ctx, W, H } = this;
    ctx.clearRect(0, 0, W, H);
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0,   '#0d1425');
    grad.addColorStop(1,   '#070c18');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
  }

  /**
   * Dibuja un depósito (rectángulo con borde redondeado y glow).
   * @param {Object} b        - bounds {x,y,w,h}
   * @param {string} fillClr  - color de relleno semitransparente
   * @param {string} borderClr- color del borde
   * @param {string} glowClr  - color del resplandor
   * @param {string} label    - etiqueta superior
   * @param {number} T        - temperatura para mostrar
   */
  _drawReservoir(b, fillClr, borderClr, glowClr, label, T) {
    const { ctx } = this;
    const r = 10; // radio de esquina

    // Glow externo
    ctx.shadowBlur  = 25;
    ctx.shadowColor = glowClr;

    // Relleno
    ctx.beginPath();
    ctx.roundRect(b.x, b.y, b.w, b.h, r);
    ctx.fillStyle = fillClr;
    ctx.fill();

    // Borde
    ctx.beginPath();
    ctx.roundRect(b.x, b.y, b.w, b.h, r);
    ctx.strokeStyle = borderClr;
    ctx.lineWidth   = 1.5;
    ctx.stroke();

    ctx.shadowBlur  = 0;
    ctx.shadowColor = 'transparent';

    // Etiqueta del depósito
    ctx.font      = '700 12px "Space Grotesk", sans-serif';
    ctx.fillStyle = borderClr;
    ctx.fillText(label, b.x + 10, b.y + 16);

    // Temperatura
    ctx.font      = '600 13px "JetBrains Mono", monospace';
    ctx.fillStyle = 'rgba(232,237,245,0.7)';
    ctx.fillText(`T = ${T} K`, b.x + b.w - 85, b.y + 16);
  }

  /** Dibuja el bloque central del sistema de Carnot. */
  _drawCenterBlock() {
    const { ctx, centerBounds: b, mode } = this;
    const r = 8;

    // Sombra azul-violeta
    ctx.shadowBlur  = 30;
    ctx.shadowColor = 'rgba(130,110,255,0.4)';

    // Fondo
    ctx.beginPath();
    ctx.roundRect(b.x, b.y, b.w, b.h, r);
    const grad = ctx.createLinearGradient(b.x, b.y, b.x, b.y + b.h);
    grad.addColorStop(0, '#1e1b4b');
    grad.addColorStop(1, '#0f0c2a');
    ctx.fillStyle = grad;
    ctx.fill();

    // Borde
    ctx.beginPath();
    ctx.roundRect(b.x, b.y, b.w, b.h, r);
    ctx.strokeStyle = '#6d5fd4';
    ctx.lineWidth   = 1.5;
    ctx.stroke();

    ctx.shadowBlur = 0;

    // Texto
    ctx.textAlign = 'center';
    const cx = b.x + b.w / 2;
    const cy = b.y + b.h / 2;

    ctx.font      = '700 11px "Space Grotesk", sans-serif';
    ctx.fillStyle = 'rgba(167,139,250,0.9)';
    ctx.fillText('SISTEMA', cx, cy - 14);

    ctx.font      = '700 15px "Space Grotesk", sans-serif';
    ctx.fillStyle = '#c4b5fd';
    ctx.fillText('CARNOT', cx, cy + 2);

    ctx.font      = '500 10px "Space Grotesk", sans-serif';
    ctx.fillStyle = 'rgba(167,139,250,0.55)';
    ctx.fillText(mode === 'refrigerator' ? 'Refrigerador' : 'Bomba de Calor', cx, cy + 18);

    ctx.textAlign = 'left';
  }

  /**
   * Dibuja las líneas de conexión (tuberías) entre los bloques,
   * con flechas indicando la dirección del flujo.
   */
  _drawConnections() {
    const { ctx, hotBounds: hb, coldBounds: cb, centerBounds: ct } = this;
    const cx = ct.x + ct.w / 2;

    // ─── Línea QH (sistema → foco caliente) ───
    const qhY1 = ct.y;
    const qhY2 = hb.y + hb.h;
    this._drawDashedLine(ctx, cx - 30, qhY1, cx - 30, qhY2, this.HOT_COLOR);
    this._drawArrowHead(ctx, cx - 30, qhY2 + 1, 'up', this.HOT_COLOR);

    // ─── Línea QL (foco frío → sistema) ───
    const qlY1 = cb.y;
    const qlY2 = ct.y + ct.h;
    this._drawDashedLine(ctx, cx + 30, qlY1, cx + 30, qlY2, this.COLD_COLOR);
    this._drawArrowHead(ctx, cx + 30, qlY2 - 1, 'down', this.COLD_COLOR);

    // ─── Línea W (trabajo entrante lateral) ───
    const wX1 = ct.x - 55;
    const wX2 = ct.x;
    const wY  = ct.y + ct.h / 2;
    this._drawDashedLine(ctx, wX1, wY, wX2, wY, this.WORK_COLOR);
    this._drawArrowHead(ctx, wX2 - 1, wY, 'right', this.WORK_COLOR);

    // Etiqueta "W" en la línea lateral
    ctx.font      = '700 11px "Space Grotesk", sans-serif';
    ctx.fillStyle = this.WORK_COLOR;
    ctx.textAlign = 'center';
    ctx.fillText('W', wX1 - 14, wY + 4);
    ctx.textAlign = 'left';
  }

  _drawDashedLine(ctx, x1, y1, x2, y2, color) {
    ctx.beginPath();
    ctx.setLineDash([5, 5]);
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.strokeStyle = color.replace('rgb', 'rgba').replace(')', ', 0.35)');
    ctx.lineWidth   = 1.5;
    ctx.stroke();
    ctx.setLineDash([]);
  }

  /** Dibuja una punta de flecha simple. */
  _drawArrowHead(ctx, x, y, dir, color) {
    const S = 7;
    ctx.beginPath();
    ctx.fillStyle = color;

    if (dir === 'up') {
      ctx.moveTo(x,     y);
      ctx.lineTo(x - S, y + S * 1.4);
      ctx.lineTo(x + S, y + S * 1.4);
    } else if (dir === 'down') {
      ctx.moveTo(x,     y);
      ctx.lineTo(x - S, y - S * 1.4);
      ctx.lineTo(x + S, y - S * 1.4);
    } else if (dir === 'right') {
      ctx.moveTo(x,         y);
      ctx.lineTo(x - S * 1.4, y - S);
      ctx.lineTo(x - S * 1.4, y + S);
    }
    ctx.closePath();
    ctx.fill();
  }

  /** Dibuja etiquetas QH y QL junto a las líneas de flujo. */
  _drawFlowLabels() {
    const { ctx, hotBounds: hb, coldBounds: cb, centerBounds: ct } = this;
    const cx = ct.x + ct.w / 2;

    ctx.font = '700 12px "JetBrains Mono", monospace';

    // QH label
    ctx.fillStyle = this.HOT_COLOR;
    ctx.fillText('QH', cx - 30 - 26, (ct.y + hb.y + hb.h) / 2 + 4);

    // QL label
    ctx.fillStyle = this.COLD_COLOR;
    ctx.fillText('QL', cx + 30 + 6, (ct.y + ct.h + cb.y) / 2 + 4);
  }

  /** Anima las partículas de flujo (flechas de energía). */
  _updateFlowParticles() {
    const { ctx, flowParticles } = this;
    [...flowParticles.qh, ...flowParticles.ql, ...flowParticles.w].forEach(p => {
      p.update();
      p.draw(ctx);
    });
  }

  /** Frame principal: dibuja toda la escena. */
  draw() {
    this.tick++;
    this._drawBackground();

    // Foco caliente
    this._drawReservoir(
      this.hotBounds,
      'rgba(255,80,26,0.10)',
      this.HOT_COLOR,
      'rgba(255,94,26,0.45)',
      '🔥  FOCO CALIENTE  —  TH',
      this.thermo.TH
    );

    // Foco frío
    this._drawReservoir(
      this.coldBounds,
      'rgba(0,200,255,0.08)',
      this.COLD_COLOR,
      'rgba(0,200,255,0.35)',
      '❄  FOCO FRÍO  —  TL',
      this.thermo.TL
    );

    // Partículas dentro de los depósitos
    if (this.hotSystem)  this.hotSystem.update(this.ctx);
    if (this.coldSystem) this.coldSystem.update(this.ctx);

    // Líneas de conexión
    this._drawConnections();

    // Bloque central
    this._drawCenterBlock();

    // Partículas de flujo de energía (encima de todo)
    this._updateFlowParticles();

    // Etiquetas QH / QL
    this._drawFlowLabels();
  }
}

// ─────────────────────────────────────────────
// 6. CLASE SimulationApp
//    Controlador principal: gestiona la UI, el bucle de animación
//    y la comunicación entre los demás módulos.
// ─────────────────────────────────────────────
class SimulationApp {
  constructor() {
    // Estado
    this.mode      = 'refrigerator';
    this.running   = false;
    this.animId    = null;

    // Termodinámica
    this.thermo = new Thermodynamics(400, 250);

    // Canvas y renderer
    this.canvas   = document.getElementById('sim-canvas');
    this.renderer = new CarnotRenderer(this.canvas, this.thermo);

    // Elementos del DOM
    this.els = {
      TH:       document.getElementById('input-TH'),
      TL:       document.getElementById('input-TL'),
      err:      document.getElementById('temp-error'),
      btnUpdate:document.getElementById('btn-update'),
      btnStart: document.getElementById('btn-start'),
      btnPause: document.getElementById('btn-pause'),
      btnReset: document.getElementById('btn-reset'),
      btnRef:   document.getElementById('btn-refrigerator'),
      btnHP:    document.getElementById('btn-heatpump'),

      // Resultados
      copR:     document.getElementById('val-cop-r'),
      copHP:    document.getElementById('val-cop-hp'),
      eta:      document.getElementById('val-eta'),
      indDT:    document.getElementById('ind-dT'),
      indVH:    document.getElementById('ind-vH'),
      indVL:    document.getElementById('ind-vL'),
      indMode:  document.getElementById('ind-mode'),
      cardR:    document.getElementById('card-cop-r'),
      cardHP:   document.getElementById('card-cop-hp'),

      // Leyenda
      legendText: document.getElementById('legend-text'),
      legendIcon: document.querySelector('.legend-icon'),

      // Etiquetas flotantes
      descQH: document.getElementById('desc-QH'),
      descQL: document.getElementById('desc-QL'),
      descW:  document.getElementById('desc-W'),
    };

    this._bindEvents();

    // Inicializar canvas
    this.renderer.resize();
    this._updateResults();

    // Dibujar primer frame estático
    this.renderer.draw();
  }

  // ─── EVENTOS ───────────────────────────────

  _bindEvents() {
    // Botones de modo
    this.els.btnRef.addEventListener('click', () => this._setMode('refrigerator'));
    this.els.btnHP.addEventListener('click',  () => this._setMode('heatpump'));

    // Actualizar valores
    this.els.btnUpdate.addEventListener('click', () => this._applyTemperatures());

    // Actualizar en tiempo real al tipear
    this.els.TH.addEventListener('input', () => this._applyTemperatures());
    this.els.TL.addEventListener('input', () => this._applyTemperatures());

    // Controles de simulación
    this.els.btnStart.addEventListener('click', () => this._start());
    this.els.btnPause.addEventListener('click', () => this._pause());
    this.els.btnReset.addEventListener('click', () => this._reset());

    // Responsive
    window.addEventListener('resize', () => {
      this.renderer.resize();
      if (!this.running) this.renderer.draw();
    });
  }

  // ─── MODO ──────────────────────────────────

  _setMode(mode) {
    this.mode = mode;
    this.renderer.setMode(mode);

    // Actualizar botones
    this.els.btnRef.classList.toggle('active', mode === 'refrigerator');
    this.els.btnHP.classList.toggle('active',  mode === 'heatpump');

    // Actualizar indicadores
    this.els.indMode.textContent = mode === 'refrigerator' ? 'Refrigerador' : 'Bomba de Calor';

    // Actualizar leyenda
    if (mode === 'refrigerator') {
      this.els.legendIcon.textContent = '❄';
      this.els.legendText.innerHTML   = '<strong>Modo Refrigerador:</strong> Se extrae calor del foco frío usando trabajo W, y se entrega Q<sub>H</sub> al foco caliente.';
      this.els.descQH.textContent     = 'Calor rechazado al ambiente';
      this.els.descQL.textContent     = 'Calor extraído del espacio frío';
      this.els.descW.textContent      = 'Trabajo suministrado';
    } else {
      this.els.legendIcon.textContent = '🔥';
      this.els.legendText.innerHTML   = '<strong>Modo Bomba de Calor:</strong> El objetivo es calentar el espacio caliente. El mismo ciclo entrega Q<sub>H</sub> = Q<sub>L</sub> + W al foco caliente.';
      this.els.descQH.textContent     = 'Calor entregado para calentar';
      this.els.descQL.textContent     = 'Calor extraído del exterior frío';
      this.els.descW.textContent      = 'Trabajo eléctrico consumido';
    }

    // Resaltar COP activo
    this.els.cardR.classList.toggle('active-mode',  mode === 'refrigerator');
    this.els.cardHP.classList.toggle('active-mode', mode === 'heatpump');

    if (!this.running) this.renderer.draw();
  }

  // ─── TEMPERATURAS ──────────────────────────

  _applyTemperatures() {
    const TH = parseFloat(this.els.TH.value);
    const TL = parseFloat(this.els.TL.value);

    if (isNaN(TH) || isNaN(TL) || TL >= TH || TH <= 0 || TL <= 0) {
      this.els.err.hidden = false;
      return;
    }

    this.els.err.hidden = true;
    this.thermo.TH = TH;
    this.thermo.TL = TL;

    // Actualizar partículas
    this.renderer.updateTemperatures(TH, TL);

    // Actualizar resultados
    this._updateResults();

    if (!this.running) this.renderer.draw();
  }

  // ─── RESULTADOS ────────────────────────────

  _updateResults() {
    if (!this.thermo.isValid()) return;

    const { thermo, els } = this;

    els.copR.textContent  = thermo.COP_R.toFixed(2);
    els.copHP.textContent = thermo.COP_HP.toFixed(2);
    els.eta.textContent   = (thermo.eta * 100).toFixed(2) + ' %';
    els.indDT.textContent = `${thermo.deltaT.toFixed(0)} K`;

    // Velocidades promedio de los sistemas (si ya están construidos)
    if (this.renderer.hotSystem) {
      const vH = this.renderer.hotSystem.averageSpeed.toFixed(2);
      const vL = this.renderer.coldSystem.averageSpeed.toFixed(2);
      els.indVH.textContent = `${vH} px/f`;
      els.indVL.textContent = `${vL} px/f`;
    }
  }

  // ─── BUCLE DE ANIMACIÓN ────────────────────

  _start() {
    if (this.running) return;
    this.running = true;
    this.els.btnStart.disabled = true;
    this.els.btnPause.disabled = false;
    this._loop();
  }

  _pause() {
    if (!this.running) return;
    this.running = false;
    cancelAnimationFrame(this.animId);
    this.els.btnStart.disabled = false;
    this.els.btnPause.disabled = true;
  }

  _reset() {
    this._pause();
    // Reconstruir sistemas con los valores actuales
    this.renderer.resize();
    this._updateResults();
    this.renderer.draw();
  }

  _loop() {
    if (!this.running) return;

    this.renderer.draw();

    // Actualizar indicadores de velocidad cada 30 frames
    if (this.renderer.tick % 30 === 0) {
      this._updateResults();
    }

    this.animId = requestAnimationFrame(() => this._loop());
  }
}

// ─────────────────────────────────────────────
// INICIALIZACIÓN
// Esperar a que el DOM esté listo.
// ─────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  window._app = new SimulationApp();
});
