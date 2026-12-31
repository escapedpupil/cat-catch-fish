import {
  CatId,
  FISH_BY_ID,
  FISH_CONFIGS,
  FishConfig,
  PALETTE,
} from './config';
import { CatMood, getCatMood, PlayerFishingState } from './rules';

interface AmbientFish {
  x: number; // normalized 0..1 inside pond
  y: number; // normalized 0..1 inside pond
  vx: number;
  config: FishConfig;
  scale: number;
  phase: number;
  dir: 1 | -1;
}

interface Particle {
  active: boolean;
  kind: 'splash' | 'ring' | 'bubble' | 'sparkle' | 'confetti';
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

interface FloatingPopup {
  active: boolean;
  x: number;
  y: number;
  vy: number;
  life: number;
  maxLife: number;
  text: string;
  subText?: string;
  color: string;
}

interface Butterfly {
  x: number;
  y: number;
  vx: number;
  vy: number;
  phase: number;
  color: string;
}

const PARTICLE_POOL_SIZE = 96;
const POPUP_POOL_SIZE = 16;

export interface PondRenderContext {
  player1: PlayerFishingState; // local player (bottom / lower-right dock)
  player2: PlayerFishingState; // opponent (top / upper-left dock)
  isTitle: boolean;
  isResult: boolean;
  p1Outcome: 'victory' | 'defeat' | 'draw' | null;
  p2Outcome: 'victory' | 'defeat' | 'draw' | null;
  shakeTrauma: number;
}

export class PondRenderer {
  private time = 0;
  private fishSchool: AmbientFish[] = [];
  private particles: Particle[] = [];
  private popups: FloatingPopup[] = [];
  private butterflies: Butterfly[] = [];
  private lastP1Splash = 0;
  private lastP2Splash = 0;

  constructor() {
    // Pre-allocate pooled particles (zero GC inside animation frame)
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      this.particles.push({
        active: false,
        kind: 'splash',
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        life: 0,
        maxLife: 1,
        size: 4,
        color: '#FFFFFF',
      });
    }
    for (let i = 0; i < POPUP_POOL_SIZE; i++) {
      this.popups.push({
        active: false,
        x: 0,
        y: 0,
        vy: -40,
        life: 0,
        maxLife: 1.2,
        text: '',
        color: PALETTE.coral,
      });
    }

    // Seed lovely swimming fish representing all 6 species
    const initialIds = [
      'bubble_fish',
      'bubble_fish',
      'bubble_fish',
      'goldfish',
      'goldfish',
      'spotted_crucian',
      'pink_puffer',
      'rainbow_koi',
      'moonlight_fish',
    ];
    initialIds.forEach((id, idx) => {
      const cfg = FISH_BY_ID[id] ?? FISH_CONFIGS[0];
      const dir: 1 | -1 = idx % 2 === 0 ? 1 : -1;
      this.fishSchool.push({
        x: 0.14 + (idx * 0.09) % 0.72,
        y: 0.2 + ((idx * 0.23) % 0.62),
        vx: (0.025 + (idx % 3) * 0.012) * dir,
        config: cfg,
        scale: cfg.id === 'moonlight_fish' ? 1.15 : cfg.id === 'rainbow_koi' ? 1.1 : 0.85 + (idx % 3) * 0.1,
        phase: idx * 1.3,
        dir,
      });
    });

    this.butterflies = [
      { x: 0.12, y: 0.18, vx: 0.018, vy: 0.008, phase: 0, color: '#FFD6E0' },
      { x: 0.86, y: 0.34, vx: -0.016, vy: -0.007, phase: 2.1, color: '#FFE08A' },
    ];
  }

  private spawnParticle(p: Omit<Particle, 'active'>): void {
    for (let i = 0; i < this.particles.length; i++) {
      const slot = this.particles[i];
      if (!slot.active) {
        slot.active = true;
        slot.kind = p.kind;
        slot.x = p.x;
        slot.y = p.y;
        slot.vx = p.vx;
        slot.vy = p.vy;
        slot.life = p.life;
        slot.maxLife = p.maxLife;
        slot.size = p.size;
        slot.color = p.color;
        return;
      }
    }
  }

  spawnPopup(xNorm: number, yNorm: number, text: string, color: string, subText?: string): void {
    for (let i = 0; i < this.popups.length; i++) {
      const slot = this.popups[i];
      if (!slot.active) {
        slot.active = true;
        slot.x = xNorm;
        slot.y = yNorm;
        slot.vy = -0.08;
        slot.life = 1.25;
        slot.maxLife = 1.25;
        slot.text = text;
        slot.subText = subText;
        slot.color = color;
        return;
      }
    }
  }

  private emitSplash(x: number, y: number, kind: 'cast' | 'nibble' | 'bite' | 'catch' | 'fail'): void {
    if (kind === 'nibble') {
      this.spawnParticle({
        kind: 'ring',
        x,
        y,
        vx: 0,
        vy: 0,
        life: 0.7,
        maxLife: 0.7,
        size: 14,
        color: '#FFFFFF',
      });
      this.spawnParticle({
        kind: 'bubble',
        x: x + (Math.random() - 0.5) * 0.02,
        y,
        vx: 0,
        vy: -0.04,
        life: 0.65,
        maxLife: 0.65,
        size: 5,
        color: '#E5FAFF',
      });
      return;
    }

    // Ring ripple
    this.spawnParticle({
      kind: 'ring',
      x,
      y,
      vx: 0,
      vy: 0,
      life: kind === 'bite' || kind === 'catch' ? 0.95 : 0.75,
      maxLife: kind === 'bite' || kind === 'catch' ? 0.95 : 0.75,
      size: kind === 'catch' ? 42 : kind === 'bite' ? 32 : 24,
      color: kind === 'bite' ? PALETTE.lemon : '#FFFFFF',
    });

    const count = kind === 'catch' ? 14 : kind === 'bite' ? 9 : 6;
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.3;
      const spd = kind === 'catch' ? 0.08 + Math.random() * 0.09 : 0.04 + Math.random() * 0.06;
      this.spawnParticle({
        kind: kind === 'catch' ? (i % 2 === 0 ? 'sparkle' : 'splash') : 'splash',
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd - 0.06,
        life: 0.55 + Math.random() * 0.35,
        maxLife: 0.8,
        size: kind === 'catch' ? 7 + Math.random() * 4 : 5 + Math.random() * 3,
        color:
          kind === 'catch'
            ? i % 3 === 0
              ? PALETTE.lemon
              : i % 3 === 1
              ? '#FFFFFF'
              : PALETTE.coral
            : kind === 'fail'
            ? '#CBEBF7'
            : '#FFFFFF',
      });
    }
  }

  private getLayout(w: number, h: number) {
    const isPortrait = h > w * 1.05;
    // Responsive pond oval covering central playfield beautifully in both portrait & landscape
    const pondCx = w * 0.5;
    const pondCy = isPortrait ? h * 0.455 : h * 0.49;
    const pondRx = isPortrait ? w * 0.47 : Math.min(w * 0.42, h * 0.68);
    const pondRy = isPortrait ? Math.min(h * 0.255, w * 0.58) : Math.min(h * 0.35, w * 0.29);

    // Opponent cat sits upper bank; Player cat sits lower bank (GDD §6.4!)
    const p2Pos = isPortrait
      ? { x: w * 0.27, y: pondCy - pondRy * 0.92, bobX: w * 0.4, bobY: pondCy - pondRy * 0.26, flip: false }
      : { x: pondCx - pondRx * 0.66, y: pondCy - pondRy * 0.72, bobX: pondCx - pondRx * 0.28, bobY: pondCy - pondRy * 0.12, flip: false };

    const p1Pos = isPortrait
      ? { x: w * 0.73, y: pondCy + pondRy * 0.9, bobX: w * 0.58, bobY: pondCy + pondRy * 0.26, flip: true }
      : { x: pondCx + pondRx * 0.66, y: pondCy + pondRy * 0.68, bobX: pondCx + pondRx * 0.26, bobY: pondCy + pondRy * 0.18, flip: true };

    const catScale = Math.max(0.72, Math.min(1.18, Math.min(w, h) / 620));

    return { isPortrait, pondCx, pondCy, pondRx, pondRy, p1Pos, p2Pos, catScale };
  }

  triggerCatchPopup(playerNum: 1 | 2, width: number, height: number, text: string, subText: string, color: string): void {
    const layout = this.getLayout(width, height);
    const pos = playerNum === 1 ? layout.p1Pos : layout.p2Pos;
    this.spawnPopup(pos.bobX / width, (pos.bobY - 24) / height, text, color, subText);
  }

  update(dt: number, ctx: PondRenderContext, width: number, height: number): void {
    this.time += dt;
    const layout = this.getLayout(width, height);

    // Sync splash triggers from fishing state machines
    if (ctx.player1.splashTrigger !== this.lastP1Splash) {
      this.lastP1Splash = ctx.player1.splashTrigger;
      this.emitSplash(layout.p1Pos.bobX / width, layout.p1Pos.bobY / height, ctx.player1.splashKind);
    }
    if (ctx.player2.splashTrigger !== this.lastP2Splash) {
      this.lastP2Splash = ctx.player2.splashTrigger;
      this.emitSplash(layout.p2Pos.bobX / width, layout.p2Pos.bobY / height, ctx.player2.splashKind);
    }

    // Update ambient swimming fish
    for (const f of this.fishSchool) {
      f.x += f.vx * dt;
      f.phase += dt * 4.2;
      if (f.x > 0.84) {
        f.x = 0.84;
        f.vx = -Math.abs(f.vx);
        f.dir = -1;
      } else if (f.x < 0.16) {
        f.x = 0.16;
        f.vx = Math.abs(f.vx);
        f.dir = 1;
      }
      f.y += Math.sin(this.time * 0.9 + f.phase) * 0.004 * dt;
    }

    // Butterflies
    for (const b of this.butterflies) {
      b.phase += dt * 7;
      b.x += b.vx * dt;
      b.y += Math.sin(this.time * 1.4 + b.phase * 0.2) * 0.015 * dt;
      if (b.x > 1.04) b.x = -0.04;
      if (b.x < -0.04) b.x = 1.04;
    }

    // Update particles
    for (const p of this.particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'splash') {
        p.vy += 0.25 * dt;
      }
    }

    // Update popups
    for (const pop of this.popups) {
      if (!pop.active) continue;
      pop.life -= dt;
      pop.y += pop.vy * dt;
      pop.vy *= 0.96;
      if (pop.life <= 0) pop.active = false;
    }
  }

  render(c: CanvasRenderingContext2D, w: number, h: number, rc: PondRenderContext): void {
    const layout = this.getLayout(w, h);
    c.save();

    // Subtle decaying camera shake on big catches or line snaps
    if (rc.shakeTrauma > 0.001) {
      const mag = rc.shakeTrauma * rc.shakeTrauma * 9;
      c.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
    }

    // 1. Dreamy cream-mint meadow background with smooth continuous rolling hills
    const bgGrad = c.createLinearGradient(0, 0, 0, h);
    bgGrad.addColorStop(0, '#FFF5E1');
    bgGrad.addColorStop(0.24, '#EAF6DC');
    bgGrad.addColorStop(1, '#CFEECF');
    c.fillStyle = bgGrad;
    c.fillRect(0, 0, w, h);

    // Distant smooth hill band (no sharp center triangle dip)
    c.fillStyle = '#BFE7BC';
    c.beginPath();
    c.moveTo(0, h * 0.16);
    c.bezierCurveTo(w * 0.25, h * 0.06, w * 0.45, h * 0.2, w * 0.68, h * 0.1);
    c.bezierCurveTo(w * 0.84, h * 0.04, w * 0.94, h * 0.12, w, h * 0.15);
    c.lineTo(w, h);
    c.lineTo(0, h);
    c.closePath();
    c.fill();

    // Soft secondary meadow curve
    c.fillStyle = '#C9ECC6';
    c.beginPath();
    c.moveTo(0, h * 0.36);
    c.bezierCurveTo(w * 0.32, h * 0.28, w * 0.68, h * 0.42, w, h * 0.32);
    c.lineTo(w, h);
    c.lineTo(0, h);
    c.closePath();
    c.fill();

    // Soft mint foreground meadow framing the pond
    c.fillStyle = PALETTE.grass;
    c.beginPath();
    c.ellipse(layout.pondCx, layout.pondCy, layout.pondRx + 36, layout.pondRy + 28, 0, 0, Math.PI * 2);
    c.fill();

    // Sandy soil rim
    c.fillStyle = '#EBD3AE';
    c.strokeStyle = PALETTE.ink;
    c.lineWidth = 4;
    c.beginPath();
    c.ellipse(layout.pondCx, layout.pondCy, layout.pondRx + 14, layout.pondRy + 12, 0, 0, Math.PI * 2);
    c.fill();
    c.stroke();

    // 2. Pond water interior (clipped)
    c.save();
    c.beginPath();
    c.ellipse(layout.pondCx, layout.pondCy, layout.pondRx, layout.pondRy, 0, 0, Math.PI * 2);
    c.clip();

    const waterGrad = c.createRadialGradient(
      layout.pondCx,
      layout.pondCy - layout.pondRy * 0.25,
      layout.pondRx * 0.08,
      layout.pondCx,
      layout.pondCy,
      layout.pondRx * 1.1
    );
    waterGrad.addColorStop(0, '#A6E8FB');
    waterGrad.addColorStop(0.55, PALETTE.water);
    waterGrad.addColorStop(1, PALETTE.waterDeep);
    c.fillStyle = waterGrad;
    c.fillRect(layout.pondCx - layout.pondRx, layout.pondCy - layout.pondRy, layout.pondRx * 2, layout.pondRy * 2);

    // Subtle animated sunlit caustic ribbons
    c.strokeStyle = 'rgba(255, 255, 255, 0.32)';
    c.lineWidth = 5;
    c.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const rx = layout.pondCx + Math.sin(this.time * 0.55 + i * 1.7) * layout.pondRx * 0.45;
      const ry = layout.pondCy + (i - 2.5) * layout.pondRy * 0.28;
      const len = 34 + (i % 3) * 20;
      c.beginPath();
      c.moveTo(rx - len, ry);
      c.quadraticCurveTo(rx, ry + Math.sin(this.time * 1.5 + i) * 6, rx + len, ry);
      c.stroke();
    }

    // Swimming fish beneath water surface
    for (const f of this.fishSchool) {
      const fx = layout.pondCx + (f.x - 0.5) * layout.pondRx * 1.9;
      const fy = layout.pondCy + (f.y - 0.5) * layout.pondRy * 1.8;
      this.drawSwimmingFish(c, fx, fy, f.config, f.scale * layout.catScale * 0.9, f.dir, f.phase);
    }

    // Decorative floating lily pads & waterlilies
    this.drawLilyPad(c, layout.pondCx - layout.pondRx * 0.68, layout.pondCy + layout.pondRy * 0.36, 30 * layout.catScale, 0.4, true);
    this.drawLilyPad(c, layout.pondCx + layout.pondRx * 0.66, layout.pondCy - layout.pondRy * 0.38, 28 * layout.catScale, -1.2, true);
    this.drawLilyPad(c, layout.pondCx - layout.pondRx * 0.46, layout.pondCy + layout.pondRy * 0.52, 20 * layout.catScale, 1.3, false);
    this.drawLilyPad(c, layout.pondCx + layout.pondRx * 0.48, layout.pondCy - layout.pondRy * 0.52, 21 * layout.catScale, 2.2, false);

    // Draw expanding water rings on surface
    for (const p of this.particles) {
      if (!p.active || p.kind !== 'ring') continue;
      const t = 1 - p.life / p.maxLife;
      const r = 6 + t * p.size;
      c.save();
      c.globalAlpha = (1 - t) * 0.85;
      c.strokeStyle = p.color;
      c.lineWidth = 3 * (1 - t * 0.5);
      c.beginPath();
      c.ellipse(p.x * w, p.y * h, r * 1.35, r * 0.72, 0, 0, Math.PI * 2);
      c.stroke();
      c.restore();
    }

    c.restore(); // end pond clip

    // Crisp cartoon ink outline around water edge
    c.strokeStyle = PALETTE.ink;
    c.lineWidth = 4;
    c.beginPath();
    c.ellipse(layout.pondCx, layout.pondCy, layout.pondRx, layout.pondRy, 0, 0, Math.PI * 2);
    c.stroke();

    // 3. Cute shoreline props (rocks, mushrooms, wildflowers, reeds)
    this.drawShoreDecor(c, layout);

    // 4. Opponent Cat (Upper bank)
    this.drawPlayerArea(
      c,
      rc.player2,
      layout.p2Pos,
      layout.catScale * (rc.isTitle ? 1.0 : 0.96),
      getCatMood(rc.player2, rc.p2Outcome),
      false,
      rc.isTitle
    );

    // 5. Player Cat (Lower bank)
    this.drawPlayerArea(
      c,
      rc.player1,
      layout.p1Pos,
      layout.catScale * (rc.isTitle ? 1.0 : 1.05),
      getCatMood(rc.player1, rc.p1Outcome),
      true,
      rc.isTitle
    );

    // 6. Airborne particles (splashes, bubbles, sparkles)
    for (const p of this.particles) {
      if (!p.active || p.kind === 'ring') continue;
      const alpha = Math.max(0, p.life / p.maxLife);
      c.save();
      c.globalAlpha = alpha;
      const px = p.x * w;
      const py = p.y * h;
      if (p.kind === 'sparkle') {
        c.fillStyle = p.color;
        c.strokeStyle = PALETTE.ink;
        c.lineWidth = 1.6;
        c.translate(px, py);
        c.rotate(this.time * 4);
        const s = p.size;
        c.beginPath();
        c.moveTo(0, -s);
        c.lineTo(s * 0.35, -s * 0.35);
        c.lineTo(s, 0);
        c.lineTo(s * 0.35, s * 0.35);
        c.lineTo(0, s);
        c.lineTo(-s * 0.35, s * 0.35);
        c.lineTo(-s, 0);
        c.lineTo(-s * 0.35, -s * 0.35);
        c.closePath();
        c.fill();
        c.stroke();
      } else {
        c.fillStyle = p.color;
        c.strokeStyle = p.kind === 'bubble' ? PALETTE.waterDeep : PALETTE.ink;
        c.lineWidth = 1.5;
        c.beginPath();
        c.arc(px, py, p.size * (0.5 + 0.5 * alpha), 0, Math.PI * 2);
        c.fill();
        c.stroke();
      }
      c.restore();
    }

    // 7. Gentle butterflies
    for (const b of this.butterflies) {
      const bx = b.x * w;
      const by = b.y * h;
      const flap = Math.abs(Math.sin(b.phase));
      c.save();
      c.translate(bx, by);
      c.fillStyle = b.color;
      c.strokeStyle = PALETTE.ink;
      c.lineWidth = 1.8;
      c.beginPath();
      c.ellipse(-5, 0, 5 * (0.4 + flap * 0.6), 4, -0.3, 0, Math.PI * 2);
      c.ellipse(5, 0, 5 * (0.4 + flap * 0.6), 4, 0.3, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.restore();
    }

    // 8. Floating score popups
    for (const pop of this.popups) {
      if (!pop.active) continue;
      const t = pop.life / pop.maxLife;
      c.save();
      c.globalAlpha = Math.min(1, t * 1.4);
      const px = pop.x * w;
      const py = pop.y * h;
      c.font = '700 28px "ZCOOL KuaiLe", "Fredoka", sans-serif';
      c.textAlign = 'center';
      c.lineJoin = 'round';
      c.strokeStyle = PALETTE.ink;
      c.lineWidth = 6;
      c.strokeText(pop.text, px, py);
      c.fillStyle = pop.color;
      c.fillText(pop.text, px, py);
      if (pop.subText) {
        c.font = '700 14px "Fredoka", "Noto Sans SC", sans-serif';
        c.lineWidth = 4;
        c.strokeText(pop.subText, px, py + 20);
        c.fillStyle = '#FFFFFF';
        c.fillText(pop.subText, px, py + 20);
      }
      c.restore();
    }

    c.restore();
  }

  private drawSwimmingFish(
    c: CanvasRenderingContext2D,
    x: number,
    y: number,
    fish: FishConfig,
    scale: number,
    dir: 1 | -1,
    phase: number
  ): void {
    c.save();
    c.translate(x, y);
    c.scale(dir * scale, scale);
    c.globalAlpha = fish.id === 'moonlight_fish' ? 0.85 : 0.68;

    const tailWag = Math.sin(phase) * 5;
    if (fish.id === 'moonlight_fish') {
      c.fillStyle = 'rgba(214, 200, 255, 0.45)';
      c.beginPath();
      c.ellipse(0, 0, 28, 16, 0, 0, Math.PI * 2);
      c.fill();
    }

    // Tail
    c.fillStyle = fish.finColor;
    c.beginPath();
    c.moveTo(-14, 0);
    c.lineTo(-27, -9 + tailWag);
    c.lineTo(-24, tailWag * 0.4);
    c.lineTo(-27, 9 + tailWag);
    c.closePath();
    c.fill();

    // Body
    c.fillStyle = fish.bodyColor;
    c.beginPath();
    c.ellipse(0, 0, fish.id === 'pink_puffer' ? 16 : 19, fish.id === 'pink_puffer' ? 13 : 9.5, 0, 0, Math.PI * 2);
    c.fill();

    // Subtle accent spot
    c.fillStyle = fish.accentColor;
    c.globalAlpha = 0.72;
    c.beginPath();
    c.arc(2, -1, 4.5, 0, Math.PI * 2);
    c.fill();

    c.restore();
  }

  private drawLilyPad(
    c: CanvasRenderingContext2D,
    x: number,
    y: number,
    r: number,
    rot: number,
    withFlower: boolean
  ): void {
    c.save();
    c.translate(x, y + Math.sin(this.time * 1.4 + rot) * 2.2);
    c.rotate(rot);
    c.fillStyle = PALETTE.grass;
    c.strokeStyle = PALETTE.ink;
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(0, 0);
    c.arc(0, 0, r, 0.25, Math.PI * 2 - 0.25);
    c.closePath();
    c.fill();
    c.stroke();

    if (withFlower) {
      c.fillStyle = PALETTE.lotusPink;
      for (let i = 0; i < 6; i++) {
        c.save();
        c.rotate((i * Math.PI) / 3);
        c.beginPath();
        c.ellipse(0, -r * 0.34, r * 0.16, r * 0.28, 0, 0, Math.PI * 2);
        c.fill();
        c.stroke();
        c.restore();
      }
      c.fillStyle = PALETTE.lemon;
      c.beginPath();
      c.arc(0, 0, r * 0.18, 0, Math.PI * 2);
      c.fill();
      c.stroke();
    }
    c.restore();
  }

  private drawShoreDecor(
    c: CanvasRenderingContext2D,
    layout: ReturnType<PondRenderer['getLayout']>
  ): void {
    const { pondCx, pondCy, pondRx, pondRy, catScale } = layout;
    const drawRock = (x: number, y: number, r: number) => {
      c.fillStyle = '#D5D8D8';
      c.strokeStyle = PALETTE.ink;
      c.lineWidth = 2.5;
      c.beginPath();
      c.ellipse(x, y, r * 1.25, r * 0.78, 0, 0, Math.PI * 2);
      c.fill();
      c.stroke();
    };
    const drawMushroom = (x: number, y: number, s: number) => {
      c.save();
      c.translate(x, y);
      c.scale(s, s);
      c.fillStyle = '#FFF7EA';
      c.strokeStyle = PALETTE.ink;
      c.lineWidth = 2.5;
      c.fillRect(-5, 0, 10, 12);
      c.strokeRect(-5, 0, 10, 12);
      c.fillStyle = PALETTE.coral;
      c.beginPath();
      c.arc(0, 2, 13, Math.PI, 0);
      c.closePath();
      c.fill();
      c.stroke();
      c.fillStyle = '#FFFFFF';
      c.beginPath();
      c.arc(-5, -4, 2.5, 0, Math.PI * 2);
      c.arc(5, -3, 2, 0, Math.PI * 2);
      c.fill();
      c.restore();
    };
    const drawFlower = (x: number, y: number, color: string, s: number) => {
      c.save();
      c.translate(x, y);
      c.scale(s, s);
      c.fillStyle = color;
      c.strokeStyle = PALETTE.ink;
      c.lineWidth = 2;
      for (let i = 0; i < 5; i++) {
        const a = (i * Math.PI * 2) / 5 + this.time * 0.08;
        c.beginPath();
        c.arc(Math.cos(a) * 6, Math.sin(a) * 6, 4.5, 0, Math.PI * 2);
        c.fill();
        c.stroke();
      }
      c.fillStyle = PALETTE.lemon;
      c.beginPath();
      c.arc(0, 0, 3.8, 0, Math.PI * 2);
      c.fill();
      c.restore();
    };

    const drawReeds = (x: number, y: number, s: number) => {
      c.save();
      c.translate(x, y);
      c.scale(s, s);
      const sway = Math.sin(this.time * 1.6 + x * 0.01) * 4;
      c.strokeStyle = PALETTE.ink;
      c.lineCap = 'round';
      for (const offset of [-8, 0, 8]) {
        const h = offset === 0 ? 34 : 25;
        c.lineWidth = 6.5;
        c.strokeStyle = PALETTE.ink;
        c.beginPath();
        c.moveTo(offset, 0);
        c.quadraticCurveTo(offset + sway * 0.5, -h * 0.5, offset + sway, -h);
        c.stroke();
        c.lineWidth = 3.2;
        c.strokeStyle = '#57A97C';
        c.stroke();
        if (offset === 0) {
          c.fillStyle = '#A8744B';
          c.strokeStyle = PALETTE.ink;
          c.lineWidth = 2;
          c.beginPath();
          c.ellipse(offset + sway, -h - 4, 4, 8.5, 0.08, 0, Math.PI * 2);
          c.fill();
          c.stroke();
        }
      }
      c.restore();
    };

    drawReeds(pondCx - pondRx * 0.96, pondCy - pondRy * 0.12, catScale * 0.95);
    drawReeds(pondCx + pondRx * 0.96, pondCy + pondRy * 0.24, catScale * 0.92);
    drawRock(pondCx - pondRx * 0.98, pondCy + pondRy * 0.2, 13 * catScale);
    drawRock(pondCx + pondRx * 0.98, pondCy - pondRy * 0.14, 15 * catScale);
    drawMushroom(pondCx - pondRx * 0.88, pondCy + pondRy * 0.68, catScale * 0.9);
    drawMushroom(pondCx + pondRx * 0.9, pondCy - pondRy * 0.56, catScale * 0.82);
    drawFlower(pondCx - pondRx * 0.95, pondCy - pondRy * 0.4, '#FFB3C6', catScale * 0.95);
    drawFlower(pondCx + pondRx * 0.92, pondCy + pondRy * 0.5, '#FFFFFF', catScale * 0.9);
    drawFlower(pondCx + pondRx * 0.26, pondCy - pondRy * 1.15, '#FFE08A', catScale * 0.85);
    drawFlower(pondCx - pondRx * 0.34, pondCy + pondRy * 1.15, '#D6C8FF', catScale * 0.85);
  }

  private drawPlayerArea(
    c: CanvasRenderingContext2D,
    player: PlayerFishingState,
    pos: { x: number; y: number; bobX: number; bobY: number; flip: boolean },
    scale: number,
    mood: CatMood,
    isLocal: boolean,
    isTitle: boolean
  ): void {
    const dir = pos.flip ? -1 : 1;

    // 1. Cozy cushion under the cat
    c.save();
    c.translate(pos.x, pos.y + 22 * scale);
    c.fillStyle = player.catId === 'orange_cat' ? PALETTE.coral : PALETTE.lavender;
    c.strokeStyle = PALETTE.ink;
    c.lineWidth = 3;
    c.beginPath();
    c.ellipse(0, 0, 38 * scale, 16 * scale, 0, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.restore();

    // 2. Cute little fish basket beside the cat
    const bx = pos.x - dir * 48 * scale;
    const by = pos.y + 16 * scale;
    c.save();
    c.translate(bx, by);
    c.fillStyle = '#D9A76A';
    c.strokeStyle = PALETTE.ink;
    c.lineWidth = 3;
    c.beginPath();
    c.roundRect(-15 * scale, -10 * scale, 30 * scale, 22 * scale, 7 * scale);
    c.fill();
    c.stroke();
    // Show tiny fish tail peeking out if player has caught fish
    if (player.catches.length > 0) {
      c.fillStyle = PALETTE.coral;
      c.beginPath();
      c.moveTo(0, -10 * scale);
      c.lineTo(-7 * scale, -21 * scale);
      c.lineTo(7 * scale, -21 * scale);
      c.closePath();
      c.fill();
      c.stroke();
    }
    c.restore();

    // 3. Draw fishing rod & line when casting/waiting/reeling/hook
    const rodBaseX = pos.x + dir * 18 * scale;
    const rodBaseY = pos.y + 4 * scale;
    const castSwing =
      mood === 'casting'
        ? -0.7 + Math.min(1, player.phaseTimer / 0.45) * 1.15
        : mood === 'reeling'
        ? -0.25 - (player.tension / 100) * 0.28
        : mood === 'bite'
        ? -0.18
        : 0;

    const rodLen = 84 * scale;
    const bend = mood === 'reeling' ? (player.tension / 100) * 28 * scale : 4 * scale;
    const tipX = rodBaseX + dir * Math.cos(-0.68 + castSwing) * rodLen;
    const tipY = rodBaseY + Math.sin(-0.68 + castSwing) * rodLen + bend * 0.35;
    const ctrlX = (rodBaseX + tipX) * 0.5;
    const ctrlY = Math.min(rodBaseY, tipY) - 18 * scale - bend * 0.3;

    // Fishing line & bobber
    if (
      !isTitle &&
      (player.phase === 'WaitingBite' ||
        player.phase === 'HookPrompt' ||
        player.phase === 'Reeling' ||
        player.phase === 'Casting')
    ) {
      const bobIdleY =
        Math.sin(this.time * 3 + (isLocal ? 0 : 2)) * 2.5 +
        (player.nibbleFlash > 0 ? Math.sin(this.time * 32) * 5 : 0);
      const bobPlunge = player.phase === 'HookPrompt' ? 9 : player.phase === 'Reeling' ? 4 : 0;
      const castT = player.phase === 'Casting' ? Math.min(1, player.phaseTimer / 0.5) : 1;
      const bxLine = tipX + (pos.bobX - tipX) * castT;
      const byLine =
        tipY +
        (pos.bobY + bobIdleY + bobPlunge - tipY) * castT -
        (player.phase === 'Casting' ? Math.sin(castT * Math.PI) * 56 : 0);

      // Line
      c.save();
      c.strokeStyle = player.phase === 'Reeling' && player.tension > 78 ? PALETTE.coral : '#FFFFFF';
      c.lineWidth = player.phase === 'Reeling' && player.tension > 78 ? 2.5 : 2;
      c.beginPath();
      c.moveTo(tipX, tipY);
      if (player.phase === 'Reeling') {
        c.lineTo(bxLine, byLine);
      } else {
        c.quadraticCurveTo((tipX + bxLine) * 0.5, (tipY + byLine) * 0.5 + 18, bxLine, byLine);
      }
      c.stroke();

      // Bobber
      c.translate(bxLine, byLine);
      c.fillStyle = PALETTE.coral;
      c.strokeStyle = PALETTE.ink;
      c.lineWidth = 2.6;
      c.beginPath();
      c.arc(0, 0, 8.5 * scale, Math.PI, 0);
      c.fill();
      c.stroke();
      c.fillStyle = '#FFFFFF';
      c.beginPath();
      c.arc(0, 0, 8.5 * scale, 0, Math.PI);
      c.fill();
      c.stroke();

      // Nibble ripples hint
      if (player.nibbleFlash > 0) {
        c.strokeStyle = '#FFFFFF';
        c.lineWidth = 2.5;
        c.beginPath();
        c.arc(0, 0, (14 + (0.45 - player.nibbleFlash) * 26) * scale, 0, Math.PI * 2);
        c.stroke();
      }

      // Bite urgent exclamation badge right over bobber!
      if (player.phase === 'HookPrompt') {
        const bounce = Math.sin(this.time * 24) * 4;
        c.translate(0, -34 * scale + bounce);
        c.fillStyle = PALETTE.lemon;
        c.strokeStyle = PALETTE.ink;
        c.lineWidth = 3;
        c.beginPath();
        c.arc(0, 0, 17 * scale, 0, Math.PI * 2);
        c.fill();
        c.stroke();
        c.fillStyle = PALETTE.coral;
        c.font = `700 ${Math.round(22 * scale)}px "Fredoka", sans-serif`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText('!', 0, 1);
      }
      c.restore();
    }

    // 4. Cat character (with squash/stretch breathing!)
    this.drawCartoonCat(c, pos.x, pos.y, scale, player.catId, mood, dir);

    // 5. Draw Fishing rod over cat paws
    c.save();
    c.strokeStyle = PALETTE.ink;
    c.lineWidth = 9 * scale;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(rodBaseX, rodBaseY);
    c.quadraticCurveTo(ctrlX, ctrlY, tipX, tipY);
    c.stroke();

    c.strokeStyle = '#C98F54';
    c.lineWidth = 4.5 * scale;
    c.beginPath();
    c.moveTo(rodBaseX, rodBaseY);
    c.quadraticCurveTo(ctrlX, ctrlY, tipX, tipY);
    c.stroke();
    c.restore();

    // 6. When catching success, briefly lift the caught fish sparkling beside the cat!
    if (player.phase === 'CatchSuccess' && player.lastCatch) {
      const fish = FISH_BY_ID[player.lastCatch.fishId];
      if (fish) {
        const lift = Math.min(1, player.phaseTimer / 0.25);
        this.drawCaughtFishShowcase(c, pos.x + dir * 24 * scale, pos.y - 68 * scale * lift, fish, scale * 1.15);
      }
    }
  }

  private drawCaughtFishShowcase(
    c: CanvasRenderingContext2D,
    x: number,
    y: number,
    fish: FishConfig,
    scale: number
  ): void {
    c.save();
    c.translate(x, y);
    c.scale(scale, scale);
    if (fish.rarity !== 'common') {
      c.fillStyle = fish.rarity === 'legendary' ? PALETTE.lavender : PALETTE.lemon;
      c.globalAlpha = 0.45;
      c.beginPath();
      c.arc(0, 0, 26 + Math.sin(this.time * 8) * 3, 0, Math.PI * 2);
      c.fill();
      c.globalAlpha = 1;
    }
    c.fillStyle = fish.finColor;
    c.strokeStyle = PALETTE.ink;
    c.lineWidth = 2.8;
    c.beginPath();
    c.moveTo(-14, 0);
    c.lineTo(-27, -10);
    c.lineTo(-27, 10);
    c.closePath();
    c.fill();
    c.stroke();

    c.fillStyle = fish.bodyColor;
    c.beginPath();
    c.ellipse(0, 0, 18, 12, 0, 0, Math.PI * 2);
    c.fill();
    c.stroke();

    c.fillStyle = PALETTE.ink;
    c.beginPath();
    c.arc(8, -2, 2.5, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }

  private drawCartoonCat(
    c: CanvasRenderingContext2D,
    x: number,
    y: number,
    scale: number,
    catId: CatId,
    mood: CatMood,
    dir: number
  ): void {
    const isOrange = catId === 'orange_cat';
    const fur = isOrange ? PALETTE.orangeFur : '#FFFFFF';
    const breathe = Math.sin(this.time * 2.8 + (isOrange ? 0 : 1.5)) * 0.03;
    const bounceY =
      mood === 'catch_big' || mood === 'victory'
        ? -Math.abs(Math.sin(this.time * 9)) * 11
        : mood === 'bite'
        ? -4
        : 0;
    const lean =
      mood === 'reeling' ? -0.18 * dir : mood === 'waiting' ? 0.06 * dir : 0;

    c.save();
    c.translate(x, y + bounceY * scale);
    c.rotate(lean);
    c.scale(scale * (1 + breathe * 0.5), scale * (1 - breathe * 0.5));

    // Tail swaying gently
    const tailWag = Math.sin(this.time * (mood === 'reeling' || mood === 'victory' ? 9 : 2.8)) * 0.32;
    c.save();
    c.translate(-dir * 18, 10);
    c.rotate(tailWag - dir * 0.35);
    c.fillStyle = isOrange ? PALETTE.orangeFur : PALETTE.cowDark;
    c.strokeStyle = PALETTE.ink;
    c.lineWidth = 3.5;
    c.beginPath();
    c.roundRect(-6, -26, 12, 28, 6);
    c.fill();
    c.stroke();
    c.restore();

    // Body
    c.fillStyle = fur;
    c.strokeStyle = PALETTE.ink;
    c.lineWidth = 3.6;
    c.beginPath();
    c.ellipse(0, 6, 22, 18, 0, 0, Math.PI * 2);
    c.fill();
    c.stroke();

    // Belly patch
    if (isOrange) {
      c.fillStyle = '#FFF7EA';
      c.beginPath();
      c.ellipse(0, 9, 13, 11, 0, 0, Math.PI * 2);
      c.fill();
    } else {
      c.fillStyle = PALETTE.cowDark;
      c.beginPath();
      c.ellipse(-dir * 10, 4, 9, 10, 0.3, 0, Math.PI * 2);
      c.fill();
    }

    // Scarf (Orange cat) or Blue Bow (Cow cat)
    if (isOrange) {
      c.fillStyle = PALETTE.scarfRed;
      c.strokeStyle = PALETTE.ink;
      c.lineWidth = 3;
      c.beginPath();
      c.roundRect(-18, -10, 36, 11, 5);
      c.fill();
      c.stroke();
      // scarf tail fluttering
      c.beginPath();
      c.roundRect(-dir * 14, -3, 9, 14, 4);
      c.fill();
      c.stroke();
    } else {
      c.save();
      c.translate(0, -6);
      c.fillStyle = PALETTE.bowBlue;
      c.strokeStyle = PALETTE.ink;
      c.lineWidth = 2.6;
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(-11, -6);
      c.lineTo(-11, 6);
      c.closePath();
      c.moveTo(0, 0);
      c.lineTo(11, -6);
      c.lineTo(11, 6);
      c.closePath();
      c.fill();
      c.stroke();
      c.fillStyle = '#FFF9EE';
      c.beginPath();
      c.arc(0, 0, 3.5, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.restore();
    }

    // Big cute head
    c.save();
    c.translate(0, -26);

    // Ears
    const earPerk = mood === 'bite' ? 3 : mood === 'escape' || mood === 'defeat' ? -4 : 0;
    c.fillStyle = isOrange ? PALETTE.orangeFur : PALETTE.cowDark;
    c.strokeStyle = PALETTE.ink;
    c.lineWidth = 3.5;
    c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(-20, -6);
    c.lineTo(-24, -26 - earPerk);
    c.lineTo(-6, -16);
    c.closePath();
    c.fill();
    c.stroke();
    c.fillStyle = PALETTE.pinkNose;
    c.beginPath();
    c.moveTo(-18, -10);
    c.lineTo(-20, -20 - earPerk * 0.6);
    c.lineTo(-10, -14);
    c.closePath();
    c.fill();

    c.fillStyle = fur;
    c.beginPath();
    c.moveTo(20, -6);
    c.lineTo(24, -26 - earPerk);
    c.lineTo(6, -16);
    c.closePath();
    c.fill();
    c.stroke();
    c.fillStyle = PALETTE.pinkNose;
    c.beginPath();
    c.moveTo(18, -10);
    c.lineTo(20, -20 - earPerk * 0.6);
    c.lineTo(10, -14);
    c.closePath();
    c.fill();

    // Face circle
    c.fillStyle = fur;
    c.beginPath();
    c.ellipse(0, 0, 26, 21, 0, 0, Math.PI * 2);
    c.fill();
    c.stroke();

    // Markings
    if (isOrange) {
      c.strokeStyle = PALETTE.orangeStripe;
      c.lineWidth = 3.5;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(-7, -18);
      c.lineTo(-5, -11);
      c.moveTo(0, -19);
      c.lineTo(0, -10);
      c.moveTo(7, -18);
      c.lineTo(5, -11);
      c.stroke();
      c.fillStyle = '#FFF9EE';
      c.beginPath();
      c.ellipse(0, 8, 12, 8, 0, 0, Math.PI * 2);
      c.fill();
    } else {
      c.fillStyle = PALETTE.cowDark;
      c.beginPath();
      c.ellipse(-15, -7, 9, 9, 0.25, 0, Math.PI * 2);
      c.fill();
      c.beginPath();
      c.arc(14, -9, 6.5, 0, Math.PI * 2);
      c.fill();
    }

    // Expressions
    const blink = Math.sin(this.time * 0.8 + (isOrange ? 0 : 2.2)) > 0.96;
    c.strokeStyle = PALETTE.ink;
    c.fillStyle = PALETTE.ink;
    c.lineWidth = 3;
    c.lineCap = 'round';

    if (mood === 'catch_small' || mood === 'catch_big' || mood === 'victory') {
      c.beginPath();
      c.arc(-10, 0, 4.5, Math.PI, 0);
      c.moveTo(5.5, 0);
      c.arc(10, 0, 4.5, Math.PI, 0);
      c.stroke();
    } else if (mood === 'escape' || mood === 'defeat') {
      // Cute > < dizzy eyes
      c.beginPath();
      c.moveTo(-13, -3);
      c.lineTo(-7, 1);
      c.lineTo(-13, 4);
      c.moveTo(13, -3);
      c.lineTo(7, 1);
      c.lineTo(13, 4);
      c.stroke();
    } else if (mood === 'reeling') {
      // Determined squinting eyes + sweat drop
      c.beginPath();
      c.moveTo(-14, -2);
      c.lineTo(-6, 1);
      c.moveTo(14, -2);
      c.lineTo(6, 1);
      c.stroke();
      c.fillStyle = '#87D8F2';
      c.strokeStyle = PALETTE.ink;
      c.lineWidth = 1.8;
      c.beginPath();
      c.arc(21, -8, 4.5, 0, Math.PI * 2);
      c.fill();
      c.stroke();
    } else if (blink) {
      c.beginPath();
      c.moveTo(-14, 0);
      c.lineTo(-6, 0);
      c.moveTo(6, 0);
      c.lineTo(14, 0);
      c.stroke();
    } else {
      const er = mood === 'bite' ? 4.6 : 3.6;
      c.beginPath();
      c.arc(-10, -1, er, 0, Math.PI * 2);
      c.arc(10, -1, er, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#FFFFFF';
      c.beginPath();
      c.arc(-8.8, -2.2, 1.4, 0, Math.PI * 2);
      c.arc(11.2, -2.2, 1.4, 0, Math.PI * 2);
      c.fill();
    }

    // Cheeks
    c.fillStyle = PALETTE.pinkNose;
    c.globalAlpha = 0.55;
    c.beginPath();
    c.ellipse(-17, 6, 4.8, 2.8, 0, 0, Math.PI * 2);
    c.ellipse(17, 6, 4.8, 2.8, 0, 0, Math.PI * 2);
    c.fill();
    c.globalAlpha = 1;

    // Nose & mouth
    c.fillStyle = PALETTE.pinkNose;
    c.beginPath();
    c.arc(0, 4.5, 2.6, 0, Math.PI * 2);
    c.fill();

    c.strokeStyle = PALETTE.ink;
    c.lineWidth = 2.4;
    if (mood === 'escape' || mood === 'defeat') {
      c.beginPath();
      c.arc(0, 12, 4, Math.PI, 0);
      c.stroke();
    } else if (mood === 'bite' || mood === 'catch_big' || mood === 'victory') {
      c.fillStyle = '#FF9EAA';
      c.beginPath();
      c.arc(0, 9.5, 4.2, 0, Math.PI * 2);
      c.fill();
      c.stroke();
    } else {
      c.beginPath();
      c.arc(-3, 8.5, 3, 0, Math.PI);
      c.moveTo(0, 8.5);
      c.arc(3, 8.5, 3, 0, Math.PI);
      c.stroke();
    }

    // Victory crown!
    if (mood === 'victory') {
      c.fillStyle = PALETTE.lemon;
      c.strokeStyle = PALETTE.ink;
      c.lineWidth = 2.8;
      c.beginPath();
      c.moveTo(-14, -19);
      c.lineTo(-10, -34);
      c.lineTo(0, -25);
      c.lineTo(10, -34);
      c.lineTo(14, -19);
      c.closePath();
      c.fill();
      c.stroke();
    }

    c.restore(); // end head
    c.restore(); // end cat
  }
}
