// Interactive Midnight Starry Sky + Golden Fireworks Engine
export class NightSkyEngine {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.stars = [];
    this.shootingStars = [];
    this.rockets = [];
    this.particles = [];
    this.celebrationMode = false;
    this.lastAutoLaunch = 0;
    this.lastShootingStar = 0;
    this.rafId = null;
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    this.palettes = [
      ['#fff6d1', '#f8d878', '#e6b14c', '#d4902c'], // Champagne Gold
      ['#fff0eb', '#f5c2b0', '#eb9b88', '#e6be6c'], // Rose Gold
      ['#ffffff', '#ffe9a8', '#ffd166', '#fca311'], // Warm Sparkler
      ['#f4f7ff', '#d6e4ff', '#f8e3a3', '#e6be6c'], // Starlight Silver-Gold
    ];

    this.resize();
    this.initStars();
    this.bindEvents();
    this.start();
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = Math.floor(this.width * dpr);
    this.canvas.height = Math.floor(this.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  initStars() {
    const count = Math.min(180, Math.floor((this.width * this.height) / 7500));
    this.stars = Array.from({ length: count }, () => ({
      x: Math.random() * this.width,
      y: Math.random() * this.height * 0.85,
      r: Math.random() * 1.6 + 0.35,
      alpha: Math.random() * 0.7 + 0.25,
      twinkleSpeed: Math.random() * 0.025 + 0.008,
      phase: Math.random() * Math.PI * 2,
      warm: Math.random() > 0.65,
    }));
  }

  bindEvents() {
    window.addEventListener('resize', () => {
      this.resize();
      this.initStars();
    });

    this.canvas.addEventListener('pointerdown', (e) => {
      this.launchRocket(e.clientX, e.clientY, true);
    });
  }

  setCelebrationMode(enabled) {
    this.celebrationMode = enabled;
    if (enabled && !this.reducedMotion) {
      // Launch an immediate golden salvo
      for (let i = 0; i < 4; i++) {
        setTimeout(() => {
          const x = this.width * (0.2 + Math.random() * 0.6);
          const y = this.height * (0.16 + Math.random() * 0.32);
          this.launchRocket(x, y, i === 1);
        }, i * 260);
      }
    }
  }

  burstAt(x, y, heart = false) {
    const palette = this.palettes[Math.floor(Math.random() * this.palettes.length)];
    const count = heart ? 64 : 58 + Math.floor(Math.random() * 28);

    for (let i = 0; i < count; i++) {
      let vx, vy;
      if (heart) {
        const t = (i / count) * Math.PI * 2;
        const hx = 16 * Math.pow(Math.sin(t), 3);
        const hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
        const scale = 0.22 + Math.random() * 0.04;
        vx = hx * scale;
        vy = hy * scale;
      } else {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.14;
        const speed = 1.6 + Math.random() * 4.4;
        vx = Math.cos(angle) * speed;
        vy = Math.sin(angle) * speed;
      }

      this.particles.push({
        x,
        y,
        vx,
        vy,
        alpha: 1,
        decay: 0.011 + Math.random() * 0.012,
        size: 1.5 + Math.random() * 2.1,
        color: palette[Math.floor(Math.random() * palette.length)],
        sparkle: Math.random() > 0.5,
      });
    }
  }

  launchRocket(targetX, targetY, allowHeart = false) {
    if (this.reducedMotion) return;
    const startX = targetX + (Math.random() - 0.5) * 90;
    const startY = this.height + 10;
    const clampedTargetY = Math.max(80, Math.min(targetY, this.height * 0.68));
    const speed = 9 + Math.random() * 3.5;
    const dx = targetX - startX;
    const dy = clampedTargetY - startY;
    const dist = Math.hypot(dx, dy) || 1;

    this.rockets.push({
      x: startX,
      y: startY,
      vx: (dx / dist) * speed,
      vy: (dy / dist) * speed,
      targetY: clampedTargetY,
      trail: [],
      heart: allowHeart && Math.random() < 0.35,
    });
  }

  spawnShootingStar() {
    if (this.reducedMotion) return;
    this.shootingStars.push({
      x: Math.random() * this.width * 0.75,
      y: Math.random() * this.height * 0.32,
      vx: 7 + Math.random() * 4,
      vy: 2.5 + Math.random() * 2.2,
      len: 70 + Math.random() * 60,
      alpha: 1,
    });
  }

  tick(now) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    // Draw twinkling stars
    for (const s of this.stars) {
      const twinkle = this.reducedMotion
        ? s.alpha
        : s.alpha * (0.55 + 0.45 * Math.sin(now * 0.001 * (s.twinkleSpeed * 60) + s.phase));
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fillStyle = s.warm
        ? `rgba(248, 227, 163, ${twinkle.toFixed(3)})`
        : `rgba(235, 242, 255, ${twinkle.toFixed(3)})`;
      ctx.fill();
    }

    // Occasional shooting star
    if (!this.reducedMotion && now - this.lastShootingStar > 5500 + Math.random() * 5000) {
      this.lastShootingStar = now;
      this.spawnShootingStar();
    }

    for (let i = this.shootingStars.length - 1; i >= 0; i--) {
      const st = this.shootingStars[i];
      st.x += st.vx;
      st.y += st.vy;
      st.alpha -= 0.018;
      if (st.alpha <= 0) {
        this.shootingStars.splice(i, 1);
        continue;
      }
      const grad = ctx.createLinearGradient(st.x, st.y, st.x - st.vx * 8, st.y - st.vy * 8);
      grad.addColorStop(0, `rgba(255, 246, 214, ${st.alpha})`);
      grad.addColorStop(1, 'rgba(255, 246, 214, 0)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(st.x, st.y);
      ctx.lineTo(st.x - st.vx * 8, st.y - st.vy * 8);
      ctx.stroke();
    }

    // Auto-launch fireworks in celebration mode
    if (this.celebrationMode && !this.reducedMotion) {
      if (now - this.lastAutoLaunch > 780) {
        this.lastAutoLaunch = now;
        const x = this.width * (0.14 + Math.random() * 0.72);
        const y = this.height * (0.14 + Math.random() * 0.36);
        this.launchRocket(x, y, true);
      }
    }

    // Update & draw rockets
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const r = this.rockets[i];
      r.trail.push({ x: r.x, y: r.y });
      if (r.trail.length > 8) r.trail.shift();

      r.x += r.vx;
      r.y += r.vy;

      for (let t = 0; t < r.trail.length; t++) {
        const pt = r.trail[t];
        const ratio = t / r.trail.length;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 1.8 * ratio, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(248, 227, 163, ${ratio * 0.75})`;
        ctx.fill();
      }

      if (r.y <= r.targetY) {
        this.burstAt(r.x, r.y, r.heart);
        this.rockets.splice(i, 1);
      }
    }

    // Update & draw firework particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.vx *= 0.982;
      p.vy = p.vy * 0.982 + 0.042; // soft gravity
      p.x += p.vx;
      p.y += p.vy;
      p.alpha -= p.decay;

      if (p.alpha <= 0) {
        this.particles.splice(i, 1);
        continue;
      }

      const flicker = p.sparkle && Math.random() < 0.25 ? 0.35 : 1;
      ctx.globalAlpha = Math.max(0, p.alpha * flicker);
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fillStyle = p.color;
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    this.rafId = requestAnimationFrame((ts) => this.tick(ts));
  }

  start() {
    if (!this.rafId) {
      this.rafId = requestAnimationFrame((ts) => this.tick(ts));
    }
  }
}
