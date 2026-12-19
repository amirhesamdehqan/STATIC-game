import {
  ActiveEvent,
  ChunkData,
  Enemy,
  EnemyState,
  EnemyType,
  EventType,
  FalseSignal,
  GameSettings,
  NoisePulseRing,
  ObjectiveKind,
  Obstacle,
  Particle,
  Player,
  ResourceItem,
  ResourceType,
  SignalTrailPoint,
  UnknownSignal,
  WorldObjective,
} from './types';
import { clamp } from './rng';
import { WorldPalette } from './regions';
import { Language, getLocalizedObjectiveLabel, t } from './i18n';

export interface RenderState {
  dt: number;
  time: number;
  width: number;
  height: number;
  camX: number;
  camY: number;
  shakeX: number;
  shakeY: number;
  chunks: Iterable<ChunkData>;
  objectives: WorldObjective[];
  nearestObjectiveId: string | null;
  hoveredEnemyId: number | null;
  player: Player;
  enemies: Enemy[];
  particles: Particle[];
  pulses: NoisePulseRing[];
  trail: SignalTrailPoint[];
  falseSignal: FalseSignal;
  activeEvent: ActiveEvent | null;
  dangerLevel: number;
  glitchBurst: number;
  pulseFlash: number; // 0..1 dramatic bright monochrome explosion wave on Noise Pulse
  settings: GameSettings;
  isTitleMode: boolean;
  isTutorialMode?: boolean;
  palette: WorldPalette;
  unknownSignals: UnknownSignal[];
  transitionWave: number; // 0..1 expanding colored noise wave when entering a new Frequency World
  language: Language;
}

const SNOW_SCALE = 3; // Crisp retro analog CRT grain size (3x3 screen px per TV snow pixel)
const BLOCK_NOISE_TILE = 128;

/**
 * Full-screen procedural monochrome television static renderer.
 * Generates live pixel-by-pixel analog TV snow EVERY frame using Uint32Array
 * writes so the entire world genuinely IS animated television static.
 */
export class StaticRenderer {
  private snowCanvas: HTMLCanvasElement;
  private snowCtx: CanvasRenderingContext2D | null;
  private snowImg: ImageData | null = null;
  private snowBuf: Uint32Array | null = null;
  private snowW = 0;
  private snowH = 0;
  private prngState = 0x7a2f1c9b;

  private fineCanvas: HTMLCanvasElement;
  private fineCtx: CanvasRenderingContext2D | null;
  private finePattern: CanvasPattern | null = null;
  private fineTimer = 0;

  private blockTile: HTMLCanvasElement;
  private blockPattern: CanvasPattern | null = null;

  private scanlinePattern: CanvasPattern | null = null;
  private offTearCanvas: HTMLCanvasElement;
  private offTearCtx: CanvasRenderingContext2D | null;

  constructor() {
    this.snowCanvas = document.createElement('canvas');
    this.snowCtx = this.snowCanvas.getContext('2d', { alpha: false });

    this.fineCanvas = document.createElement('canvas');
    this.fineCanvas.width = 192;
    this.fineCanvas.height = 192;
    this.fineCtx = this.fineCanvas.getContext('2d');
    this.regenerateFineLayer();

    this.blockTile = document.createElement('canvas');
    this.blockTile.width = BLOCK_NOISE_TILE;
    this.blockTile.height = BLOCK_NOISE_TILE;
    this.buildBlockTexture();

    this.offTearCanvas = document.createElement('canvas');
    this.offTearCanvas.width = 1;
    this.offTearCanvas.height = 1;
    this.offTearCtx = this.offTearCanvas.getContext('2d');
  }

  private ensureSnowBuffer(width: number, height: number): void {
    const sw = Math.max(64, Math.ceil(width / SNOW_SCALE));
    const sh = Math.max(64, Math.ceil(height / SNOW_SCALE));
    if (sw !== this.snowW || sh !== this.snowH || !this.snowImg || !this.snowBuf) {
      this.snowW = sw;
      this.snowH = sh;
      this.snowCanvas.width = sw;
      this.snowCanvas.height = sh;
      if (this.snowCtx) {
        this.snowImg = this.snowCtx.createImageData(sw, sh);
        this.snowBuf = new Uint32Array(this.snowImg.data.buffer);
      }
    }
  }

  private buildBlockTexture(): void {
    const ctx = this.blockTile.getContext('2d');
    if (!ctx) return;
    const img = ctx.createImageData(BLOCK_NOISE_TILE, BLOCK_NOISE_TILE);
    const buf = new Uint32Array(img.data.buffer);
    let s = 0x517cc1b7;
    for (let i = 0; i < buf.length; i++) {
      s ^= s << 13;
      s ^= s >>> 17;
      s ^= s << 5;
      const lum = 8 + ((s >>> 0) % 28);
      buf[i] = (255 << 24) | (lum << 16) | (lum << 8) | lum;
    }
    ctx.putImageData(img, 0, 0);
  }

  private regenerateFineLayer(): void {
    if (!this.fineCtx) return;
    const size = this.fineCanvas.width;
    const img = this.fineCtx.createImageData(size, size);
    const buf = new Uint32Array(img.data.buffer);
    let s = (this.prngState ^= 0x9e3779b9);
    for (let i = 0; i < buf.length; i++) {
      s ^= s << 13;
      s ^= s >>> 17;
      s ^= s << 5;
      const r = (s >>> 0) & 255;
      if (r > 236) {
        const lum = 205 + (r & 31);
        buf[i] = (64 << 24) | (lum << 16) | (lum << 8) | lum;
      } else if (r < 28) {
        buf[i] = (52 << 24) | (6 << 16) | (6 << 8) | 6;
      } else {
        buf[i] = 0;
      }
    }
    this.fineCtx.putImageData(img, 0, 0);
    this.finePattern = null;
  }

  private ensurePatterns(ctx: CanvasRenderingContext2D): void {
    if (!this.blockPattern) {
      this.blockPattern = ctx.createPattern(this.blockTile, 'repeat');
    }
    if (!this.finePattern) {
      this.finePattern = ctx.createPattern(this.fineCanvas, 'repeat');
    }
    if (!this.scanlinePattern) {
      const sc = document.createElement('canvas');
      sc.width = 4;
      sc.height = 4;
      const sctx = sc.getContext('2d');
      if (sctx) {
        sctx.fillStyle = 'rgba(0,0,0,0.22)';
        sctx.fillRect(0, 0, 4, 2);
        this.scanlinePattern = ctx.createPattern(sc, 'repeat');
      }
    }
  }

  /**
   * Generates a complete frame of live, multi-layered procedural TV static.
   * Incorporates world-camera-anchored density waves so traveling in any
   * direction moves seamlessly through endless changing static fields.
   */
  private generateLiveStaticFrame(
    st: RenderState,
    stormBoost: number,
    blackoutAmt: number
  ): void {
    if (!this.snowCtx || !this.snowImg || !this.snowBuf) return;
    const sw = this.snowW;
    const sh = this.snowH;
    const buf = this.snowBuf;
    const t = st.time;
    const noiseSetting = st.settings.noiseIntensity;
    const reduced = st.settings.reducedFlashing;

    // Seed shifts every frame for genuine living TV snow
    let s = (this.prngState = (this.prngState + 0x6d2b79f5) | 0);
    const camTileX = st.camX * 0.012;
    const camTileY = st.camY * 0.012;

    // Subtle analog global brightness flicker
    const flicker = reduced
      ? 0
      : Math.sin(t * 21.3) * 4 + (Math.random() < 0.03 ? (Math.random() - 0.5) * 18 : 0);

    // Base static brightness balances authentic gray/white TV snow with crisp figure-ground contrast
    const baseGain = 0.58 + noiseSetting * 0.42 + stormBoost * 0.25 + st.pulseFlash * 0.55;
    const contrastBoost = 1 + stormBoost * 0.45 + st.glitchBurst * 0.35;
    const blackoutScale = 1 - blackoutAmt * 0.68;

    // Rolling analog interference bar row
    const bandRow = Math.floor(((t * (26 + stormBoost * 45)) % (sh + 36)) - 18);

    // Precompute occasional row jitter streaks for horizontal TV interference
    let idx = 0;
    for (let y = 0; y < sh; y++) {
      // World-anchored horizontal static density modulation
      const wy = camTileY + y * 0.042;
      const bandDist = Math.abs(y - bandRow);
      const bandLift = bandDist < 12 ? (12 - bandDist) * (2.6 + stormBoost * 3.0) : 0;

      // Occasional horizontal tear/bright interference line
      s ^= s << 13;
      s ^= s >>> 17;
      s ^= s << 5;
      const rowNoise = (s >>> 0) & 255;
      const rowSpark =
        !reduced && rowNoise > (250 - stormBoost * 18 - st.glitchBurst * 26)
          ? 28 + (rowNoise & 31)
          : 0;

      const rowWave = Math.sin(wy * 1.45 + t * 0.45) * 10;
      const rowBase = (rowWave + bandLift + rowSpark + flicker) * blackoutScale;

      for (let x = 0; x < sw; x++) {
        // Fast Xorshift32 monochrome snow sample
        s ^= s << 13;
        s ^= s >>> 17;
        s ^= s << 5;
        const r = (s >>> 0) & 255;

        // World-space macro field so traveling north/south/east/west traverses real changing static regions
        const wx = camTileX + x * 0.042;
        const field = Math.sin(wx + wy * 0.6) * 0.5 + Math.cos(wx * 0.4 - wy) * 0.5;
        const densityBias = field * 24;

        // Mix fine static distribution: rich blacks, mid grays, crisp white snow flecks
        let lum = (r * r) / 255; // Slight bias toward deeper gray/black for eye comfort & readability
        if (r > 232) {
          lum = 195 + ((r - 232) * 2.5); // Bright white analog sparks
        } else if (r > 180) {
          lum = 95 + (r - 180) * 1.4;
        } else {
          lum = lum * 0.62;
        }

        lum = (lum * baseGain * contrastBoost + densityBias + rowBase) * blackoutScale;

        // Pulse explosion briefly flashes snow brighter
        if (st.pulseFlash > 0.02) {
          lum += st.pulseFlash * 68;
        }

        const c = lum < 0 ? 0 : lum > 255 ? 255 : lum | 0;
        // True 3-stop RGB gradient colorization directly inside the live TV static pixels
        const d0 = st.palette.bgDark;
        const d1 = st.palette.bgMid;
        const d2 = st.palette.bgBright;
        let cr: number, cg: number, cb: number;
        if (c < 128) {
          cr = d0[0] + (((d1[0] - d0[0]) * c) >> 7);
          cg = d0[1] + (((d1[1] - d0[1]) * c) >> 7);
          cb = d0[2] + (((d1[2] - d0[2]) * c) >> 7);
        } else {
          const u = c - 128;
          cr = d1[0] + (((d2[0] - d1[0]) * u) >> 7);
          cg = d1[1] + (((d2[1] - d1[1]) * u) >> 7);
          cb = d1[2] + (((d2[2] - d1[2]) * u) >> 7);
        }
        buf[idx++] = (255 << 24) | (cb << 16) | (cg << 8) | cr;
      }
    }

    this.snowCtx.putImageData(this.snowImg, 0, 0);
  }

  render(ctx: CanvasRenderingContext2D, st: RenderState): void {
    this.ensurePatterns(ctx);
    this.ensureSnowBuffer(st.width, st.height);

    const { width, height, time, settings } = st;
    const fx = settings.screenEffects;
    const stormBoost =
      st.activeEvent?.type === EventType.STATIC_STORM
        ? (st.activeEvent.phase === 'active' ? 1 : 0.35) * st.activeEvent.intensity
        : 0;
    const blackoutAmt =
      st.activeEvent?.type === EventType.SIGNAL_BLACKOUT && st.activeEvent.phase === 'active'
        ? st.activeEvent.intensity
        : 0;
    const silenceAmt =
      st.activeEvent?.type === EventType.SILENCE_WINDOW && st.activeEvent.phase === 'active'
        ? st.activeEvent.intensity
        : 0;

    // 1. LIVE FULL-FRAME PROCEDURAL TV STATIC WORLD FOUNDATION
    this.generateLiveStaticFrame(st, stormBoost, blackoutAmt);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.snowCanvas, 0, 0, width, height);
    ctx.imageSmoothingEnabled = true;

    const viewLeft = st.camX - width * 0.5 + st.shakeX;
    const viewTop = st.camY - height * 0.5 + st.shakeY;

    // 2. World-space content emerging directly out of the TV static
    ctx.save();
    ctx.translate(-viewLeft, -viewTop);

    // Subtle chunk-specific static density tint & faint horizon crosshairs
    this.drawChunkAtmosphere(ctx, st.chunks, viewLeft, viewTop, width, height, silenceAmt);

    // Distortion zones
    for (const chunk of st.chunks) {
      if (chunk.genAlpha <= 0.01) continue;
      for (let i = 0; i < chunk.distortionZones.length; i++) {
        const dz = chunk.distortionZones[i];
        if (
          dz.x + dz.radius < viewLeft - 40 ||
          dz.x - dz.radius > viewLeft + width + 40 ||
          dz.y + dz.radius < viewTop - 40 ||
          dz.y - dz.radius > viewTop + height + 40
        ) {
          continue;
        }
        this.drawDistortionZone(
          ctx,
          dz.x,
          dz.y,
          dz.radius,
          dz.strength * chunk.genAlpha,
          time + dz.phase,
          dz.zoneKind
        );
      }
    }

    // Signal trail left behind moving player
    this.drawSignalTrail(ctx, st.trail, st.palette.playerRgb);

    // Noise Pulse wave rings (including exact 250u destruction edge)
    this.drawPulseRings(ctx, st.pulses);

    // Collectible resources
    const resAccent = `rgb(${st.palette.coreRgb[0]},${st.palette.coreRgb[1]},${st.palette.coreRgb[2]})`;
    for (const chunk of st.chunks) {
      if (chunk.genAlpha <= 0.01) continue;
      for (let i = 0; i < chunk.resources.length; i++) {
        const r = chunk.resources[i];
        if (r.collected) continue;
        if (
          r.x < viewLeft - 50 ||
          r.x > viewLeft + width + 50 ||
          r.y < viewTop - 50 ||
          r.y > viewTop + height + 50
        ) {
          continue;
        }
        this.drawResource(ctx, r, time, chunk.genAlpha, resAccent);
      }
    }

    // False signal decoy
    if (st.falseSignal.active) {
      this.drawFalseSignal(ctx, st.falseSignal, time);
    }

    // Unknown Signals (unusual distortions in the static)
    for (let i = 0; i < st.unknownSignals.length; i++) {
      const us = st.unknownSignals[i];
      if (us.discovered) continue;
      if (
        us.x < viewLeft - 140 ||
        us.x > viewLeft + width + 140 ||
        us.y < viewTop - 140 ||
        us.y > viewTop + height + 140
      ) {
        continue;
      }
      this.drawUnknownSignal(ctx, us, time, st.palette, st.language);
    }

    // Obstacles (solid dark corrupted signal monoliths emerging from static)
    for (const chunk of st.chunks) {
      if (chunk.genAlpha <= 0.01) continue;
      for (let i = 0; i < chunk.obstacles.length; i++) {
        const o = chunk.obstacles[i];
        if (
          o.x + o.w < viewLeft - 20 ||
          o.x > viewLeft + width + 20 ||
          o.y + o.h < viewTop - 20 ||
          o.y > viewTop + height + 20
        ) {
          continue;
        }
        this.drawObstacle(ctx, o, time, chunk.genAlpha);
      }
    }

    // Mission objectives (Signal Cores, Transmitters, Lost Beacons, Anomalies, Nodes)
    for (let i = 0; i < st.objectives.length; i++) {
      const obj = st.objectives[i];
      if (obj.completed) continue;
      if (
        obj.x < viewLeft - 90 ||
        obj.x > viewLeft + width + 90 ||
        obj.y < viewTop - 90 ||
        obj.y > viewTop + height + 90
      ) {
        continue;
      }
      this.drawObjective(ctx, obj, time, obj.id === st.nearestObjectiveId, st.isTitleMode, st.palette, st.language);
    }

    // Active stealth execution approach tether line
    if (st.player.executeTargetId !== null) {
      const tgt = st.enemies.find((en) => en.active && en.id === st.player.executeTargetId);
      if (tgt) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255,255,255,0.68)';
        ctx.lineWidth = 1.4;
        ctx.setLineDash([5, 6]);
        ctx.beginPath();
        ctx.moveTo(st.player.x, st.player.y);
        ctx.lineTo(tgt.x, tgt.y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
    }

    // Enemies (with static assembly spawn animation, clear facing cones & stealth highlights)
    for (let i = 0; i < st.enemies.length; i++) {
      const e = st.enemies[i];
      if (!e.active) continue;
      if (
        e.x < viewLeft - 320 ||
        e.x > viewLeft + width + 320 ||
        e.y < viewTop - 320 ||
        e.y > viewTop + height + 320
      ) {
        continue;
      }
      const enemyAccent = `rgb(${st.palette.enemyRgb[0]},${st.palette.enemyRgb[1]},${st.palette.enemyRgb[2]})`;
      this.drawEnemy(
        ctx,
        e,
        time,
        st.player,
        st.isTitleMode,
        Boolean(st.isTutorialMode),
        e.id === st.hoveredEnemyId || e.id === st.player.executeTargetId,
        enemyAccent,
        st.language
      );
    }

    // Player humanoid (smoothly emerges from snow when moving, dissolves INTO snow when still)
    this.drawPlayer(ctx, st.player, time, st.isTitleMode, st.palette);

    // Massive static particle pool (enemy disintegration, spawn sparks, motion motes)
    this.drawParticles(ctx, st.particles, st.palette.playerRgb);

    ctx.restore(); // exit world space

    // 3. Second drifting fine static overlay layer so foreground & background knit together as ONE signal
    this.fineTimer += st.dt;
    if (this.fineTimer >= 0.065) {
      this.fineTimer = 0;
      this.regenerateFineLayer();
    }
    if (this.finePattern && settings.noiseIntensity > 0.05) {
      ctx.save();
      const ox = Math.floor(-st.camX * 0.35 + Math.sin(time * 31) * 40);
      const oy = Math.floor(-st.camY * 0.35 + Math.cos(time * 27) * 40);
      ctx.globalAlpha = clamp(0.28 + settings.noiseIntensity * 0.38 + stormBoost * 0.25, 0.2, 0.9);
      ctx.translate(ox, oy);
      ctx.fillStyle = this.finePattern;
      ctx.fillRect(-ox, -oy, width + 8, height + 8);
      ctx.restore();
    }

    // 4. Horizontal CRT interference lines
    if (fx > 0.05) {
      this.drawInterference(
        ctx,
        width,
        height,
        time,
        fx,
        stormBoost,
        st.glitchBurst,
        settings.reducedFlashing
      );
    }

    // 5. Blackout radial focus field
    if (blackoutAmt > 0.02 && !st.isTitleMode) {
      const px = width * 0.5 + (st.player.x - st.camX);
      const py = height * 0.5 + (st.player.y - st.camY);
      const grad = ctx.createRadialGradient(px, py, 75, px, py, Math.max(width, height) * 0.42);
      grad.addColorStop(0, `rgba(0, 0, 0, ${0.1 * blackoutAmt})`);
      grad.addColorStop(0.55, `rgba(0, 0, 0, ${0.72 * blackoutAmt})`);
      grad.addColorStop(1, `rgba(0, 0, 0, ${0.92 * blackoutAmt})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);
    }

    // 6. Subtle CRT scanlines & vignette
    if (this.scanlinePattern && fx > 0.08) {
      ctx.save();
      ctx.globalAlpha = 0.26 * fx;
      ctx.fillStyle = this.scanlinePattern;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }

    this.drawVignette(ctx, width, height, st.dangerLevel, st.player.campStage, time, fx);

    // 7. Occasional analog horizontal screen tear on glitch/pulse/storm
    if (
      fx > 0.2 &&
      !settings.reducedFlashing &&
      (st.glitchBurst > 0.16 || st.pulseFlash > 0.2 || (stormBoost > 0.45 && Math.random() < 0.05))
    ) {
      this.applyScreenTear(
        ctx,
        width,
        height,
        st.pulseFlash > 0.2 || st.glitchBurst > 0.35 ? 4 : 1,
        Math.max(st.glitchBurst, st.pulseFlash)
      );
    }

    // Brief white analog wash right on Noise Pulse burst
    if (st.pulseFlash > 0.02 && !settings.reducedFlashing) {
      ctx.fillStyle = `rgba(255,255,255,${st.pulseFlash * 0.24})`;
      ctx.fillRect(0, 0, width, height);
    }

    // Expanding colored static wave when entering a new Frequency World
    if (st.transitionWave > 0.005 && st.transitionWave < 0.995 && !settings.reducedFlashing) {
      this.drawTransitionWave(ctx, width, height, st.transitionWave, st.palette);
    }

    ctx.restore();
  }

  private drawChunkAtmosphere(
    ctx: CanvasRenderingContext2D,
    chunks: Iterable<ChunkData>,
    left: number,
    top: number,
    w: number,
    h: number,
    silenceAmt: number
  ): void {
    const step = 180;
    const startX = Math.floor(left / step) * step;
    const startY = Math.floor(top / step) * step;

    ctx.save();
    // Apply subtle per-chunk noise density shift so regions feel distinct
    for (const ch of chunks) {
      const x = ch.cx * 720;
      const y = ch.cy * 720;
      if (x + 720 < left || x > left + w || y + 720 < top || y > top + h) continue;
      if (Math.abs(ch.noiseBias) > 0.04) {
        ctx.fillStyle =
          ch.noiseBias > 0
            ? `rgba(255,255,255,${ch.noiseBias * 0.22 * ch.genAlpha})`
            : `rgba(0,0,0,${-ch.noiseBias * 0.5 * ch.genAlpha})`;
        ctx.fillRect(x, y, 720, 720);
      }
    }

    // Ultra-faint broadcast calibration ticks so camera velocity reads effortlessly
    const tickAlpha = silenceAmt > 0.1 ? 0.24 : 0.15;
    ctx.strokeStyle = `rgba(0,0,0,${tickAlpha})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = startX; x <= left + w + step; x += step) {
      for (let y = startY; y <= top + h + step; y += step) {
        ctx.moveTo(x - 4, y);
        ctx.lineTo(x + 4, y);
        ctx.moveTo(x, y - 4);
        ctx.lineTo(x, y + 4);
      }
    }
    ctx.stroke();
    ctx.restore();
  }

  private drawDistortionZone(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    r: number,
    strength: number,
    t: number,
    zoneKind: 'distortion' | 'frost' | 'solar' | 'echo' = 'distortion'
  ): void {
    ctx.save();
    const grad = ctx.createRadialGradient(x, y, r * 0.1, x, y, r);
    if (zoneKind === 'frost') {
      grad.addColorStop(0, `rgba(124,232,255,${0.26 * strength})`);
      grad.addColorStop(0.65, `rgba(18,74,116,${0.24 * strength})`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
    } else if (zoneKind === 'solar') {
      grad.addColorStop(0, `rgba(255,196,78,${0.28 * strength})`);
      grad.addColorStop(0.65, `rgba(128,48,8,${0.24 * strength})`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
    } else if (zoneKind === 'echo') {
      grad.addColorStop(0, `rgba(110,245,164,${0.24 * strength})`);
      grad.addColorStop(0.65, `rgba(12,68,42,${0.22 * strength})`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
    } else {
      grad.addColorStop(0, `rgba(255,255,255,${0.22 * strength})`);
      grad.addColorStop(0.65, `rgba(0,0,0,${0.28 * strength})`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle =
      zoneKind === 'frost'
        ? `rgba(124,232,255,${0.62 * strength})`
        : zoneKind === 'solar'
          ? `rgba(255,196,78,${0.62 * strength})`
          : zoneKind === 'echo'
            ? `rgba(110,245,164,${0.56 * strength})`
            : `rgba(10,10,10,${0.62 * strength})`;
    ctx.lineWidth = 1.6;
    ctx.setLineDash(zoneKind === 'frost' ? [10, 6] : [7, 9]);
    ctx.lineDashOffset = -t * 22;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle =
      zoneKind === 'frost'
        ? `rgba(180,246,255,${0.32 * strength})`
        : zoneKind === 'solar'
          ? `rgba(255,214,120,${0.34 * strength})`
          : zoneKind === 'echo'
            ? `rgba(110,245,164,${0.28 * strength})`
            : `rgba(255,255,255,${0.32 * strength})`;
    for (let i = 0; i < 5; i++) {
      const yy = y + Math.sin(t * 2.8 + i * 1.7) * r * 0.65;
      const halfSpan = Math.sqrt(Math.max(0, r * r - (yy - y) * (yy - y))) * 0.7;
      ctx.fillRect(x - halfSpan, yy, halfSpan * 2, 2);
    }
    ctx.restore();
  }

  private drawObstacle(
    ctx: CanvasRenderingContext2D,
    o: Obstacle,
    time: number,
    genAlpha: number
  ): void {
    ctx.save();
    const isShiftingOpen = o.kind === 'shifting' && o.solid === false;
    ctx.globalAlpha = isShiftingOpen ? genAlpha * 0.34 : genAlpha;

    // Deep high-contrast dark static monolith so solid collision stands out cleanly from TV snow
    ctx.fillStyle = this.blockPattern ?? '#0a0a0a';
    ctx.fillRect(o.x, o.y, o.w, o.h);

    // Slight dark inner wash for instant readability
    ctx.fillStyle =
      o.kind === 'moving'
        ? 'rgba(5,5,5,0.62)'
        : o.kind === 'shifting'
          ? isShiftingOpen
            ? 'rgba(10,58,36,0.22)'
            : 'rgba(6,38,24,0.74)'
          : 'rgba(5,5,5,0.74)';
    ctx.fillRect(o.x, o.y, o.w, o.h);

    // Crisp double-edge monochrome rim (black shadow + bright white/emerald highlight)
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 3;
    if (isShiftingOpen) ctx.setLineDash([6, 6]);
    ctx.strokeRect(o.x - 1, o.y - 1, o.w + 2, o.h + 2);

    ctx.strokeStyle =
      o.kind === 'shifting'
        ? isShiftingOpen
          ? 'rgba(110,245,164,0.65)'
          : 'rgba(110,245,164,0.95)'
        : o.kind === 'moving'
          ? 'rgba(255,255,255,0.9)'
          : 'rgba(240,240,240,0.68)';
    ctx.lineWidth = o.kind === 'shifting' ? 1.7 : 1.25;
    ctx.strokeRect(o.x + 0.5, o.y + 0.5, o.w - 1, o.h - 1);
    ctx.setLineDash([]);

    // Subtle moving static chevrons inside dynamic barriers
    if (o.kind === 'moving') {
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 1;
      const shift = (time * 22) % 12;
      ctx.beginPath();
      ctx.rect(o.x, o.y, o.w, o.h);
      ctx.clip();
      for (let i = -o.h; i < o.w + o.h; i += 12) {
        ctx.moveTo(o.x + i + shift, o.y);
        ctx.lineTo(o.x + i + shift - o.h, o.y + o.h);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawSignalTrail(
    ctx: CanvasRenderingContext2D,
    trail: SignalTrailPoint[],
    playerRgb: [number, number, number]
  ): void {
    if (trail.length === 0) return;
    ctx.save();
    for (let i = 0; i < trail.length; i++) {
      const pt = trail[i];
      if (pt.alpha <= 0.01) continue;
      ctx.fillStyle = `rgba(0,0,0,${pt.alpha * 0.38})`;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.radius + 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(${playerRgb[0]},${playerRgb[1]},${playerRgb[2]},${pt.alpha * 0.45})`;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.radius * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawPulseRings(ctx: CanvasRenderingContext2D, pulses: NoisePulseRing[]): void {
    ctx.save();
    for (let i = 0; i < pulses.length; i++) {
      const p = pulses[i];
      if (!p.active) continue;
      const isRed = p.color === 'red';

      // Dark contrast backing ring so the white pulse wave reads crisply over bright static snow
      ctx.strokeStyle = `rgba(0,0,0,${p.alpha * 0.65})`;
      ctx.lineWidth = p.fromPlayer ? 7 : 4;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.stroke();

      const ringColor =
        p.color === 'red'
          ? `rgba(224,49,49,${p.alpha * 0.92})`
          : p.color === 'cyan'
            ? `rgba(124,232,255,${p.alpha * 0.95})`
            : p.color === 'amber'
              ? `rgba(255,198,84,${p.alpha * 0.95})`
              : p.color === 'violet'
                ? `rgba(230,118,242,${p.alpha * 0.92})`
                : p.color === 'emerald'
                  ? `rgba(110,245,164,${p.alpha * 0.92})`
                  : `rgba(255,255,255,${p.alpha * 0.96})`;
      ctx.strokeStyle = ringColor;
      ctx.lineWidth = p.fromPlayer ? 3.2 : 2.2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.stroke();

      if (p.fromPlayer && p.radius > 24) {
        const inner = Math.max(0, p.radius - 26);
        const grad = ctx.createRadialGradient(p.x, p.y, inner, p.x, p.y, p.radius);
        grad.addColorStop(0, 'rgba(255,255,255,0)');
        grad.addColorStop(1, `rgba(255,255,255,${p.alpha * 0.28})`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private drawResource(
    ctx: CanvasRenderingContext2D,
    r: ResourceItem,
    time: number,
    genAlpha: number,
    accent: string
  ): void {
    const bob = Math.sin(time * 2.8 + r.pulsePhase) * 2.5;
    const pulse = 0.78 + Math.sin(time * 4.5 + r.pulsePhase) * 0.22;
    ctx.save();
    ctx.globalAlpha = genAlpha;
    ctx.translate(r.x, r.y + bob);

    // Expanding contrast beacon ring
    const beacon = (time * 0.7 + r.pulsePhase) % 1;
    ctx.strokeStyle = `rgba(0,0,0,${(1 - beacon) * 0.5})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 12 + beacon * 18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = accent;
    ctx.globalAlpha = genAlpha * (1 - beacon) * 0.75;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, 12 + beacon * 18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = genAlpha;

    // Solid dark backing disc so glyph pops unambiguously from raw TV snow
    ctx.fillStyle = 'rgba(5,5,5,0.88)';
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.8;

    if (r.type === ResourceType.SIGNAL_FRAGMENT) {
      ctx.rotate(time * 0.9 + r.pulsePhase);
      ctx.fillRect(-9, -9, 18, 18);
      ctx.strokeRect(-9, -9, 18, 18);
      ctx.globalAlpha = genAlpha * pulse;
      ctx.fillStyle = accent;
      ctx.fillRect(-3, -3, 6, 6);
    } else if (r.type === ResourceType.STABILITY_SHARD) {
      ctx.beginPath();
      ctx.moveTo(0, -12);
      ctx.lineTo(9, 0);
      ctx.lineTo(0, 12);
      ctx.lineTo(-9, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-4, 0);
      ctx.lineTo(4, 0);
      ctx.stroke();
    } else {
      ctx.fillRect(-9, -9, 18, 18);
      ctx.strokeRect(-9, -9, 18, 18);
      ctx.strokeRect(-4, -4, 8, 8);
      ctx.fillStyle = accent;
      ctx.fillRect(-1.5, -1.5, 3, 3);
    }
    ctx.restore();
  }

  private drawFalseSignal(ctx: CanvasRenderingContext2D, fs: FalseSignal, time: number): void {
    const fade = clamp(fs.life / 1.5, 0, 1);
    const jitter = Math.sin(time * 42) * 2.5;
    ctx.save();
    ctx.translate(fs.x + jitter, fs.y);
    ctx.globalAlpha = 0.72 * fade;

    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.strokeStyle = '#ffffff';
    ctx.setLineDash([3, 3]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, -9, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(-6.5, -2, 13, 16, 3);
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  private drawUnknownSignal(
    ctx: CanvasRenderingContext2D,
    us: UnknownSignal,
    time: number,
    palette: WorldPalette,
    lang: Language
  ): void {
    const [ar, ag, ab] = palette.anomalyRgb;
    const inten = clamp(0.45 + us.intensity * 0.55, 0.45, 1);
    const pulse = 0.7 + Math.sin(time * 3.8 + us.phase) * 0.3;
    ctx.save();
    ctx.translate(us.x, us.y);

    // Wide soft atmospheric glow pulsing inside the static
    const glow = ctx.createRadialGradient(0, 0, 6, 0, 0, 82 + pulse * 18);
    glow.addColorStop(0, `rgba(${ar},${ag},${ab},${0.36 * inten})`);
    glow.addColorStop(0.45, `rgba(${ar},${ag},${ab},${0.14 * inten})`);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 100, 0, Math.PI * 2);
    ctx.fill();

    // Expanding & contracting distortion rings
    for (let k = 0; k < 3; k++) {
      const p = (time * 0.48 + us.phase + k * 0.33) % 1;
      const r = 14 + p * 58;
      ctx.strokeStyle = `rgba(${ar},${ag},${ab},${(1 - p) * 0.85 * inten})`;
      ctx.lineWidth = k === 0 ? 2 : 1.2;
      ctx.setLineDash([8 + k * 3, 6]);
      ctx.lineDashOffset = (k % 2 === 0 ? -1 : 1) * time * 30;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Floating orbiting anomaly particles
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2 + time * (1.2 + (i % 3) * 0.4);
      const rad = 22 + Math.sin(time * 3 + i * 1.3 + us.phase) * 14;
      const px = Math.cos(ang) * rad;
      const py = Math.sin(ang) * rad;
      ctx.fillStyle = i % 2 === 0 ? `rgb(${ar},${ag},${ab})` : '#ffffff';
      ctx.fillRect(px - 1.5, py - 1.5, 3, 3);
    }

    // Glitchy diamond core
    ctx.save();
    ctx.rotate(Math.PI / 4 + Math.sin(time * 1.9 + us.phase) * 0.25);
    ctx.fillStyle = 'rgba(5,5,5,0.88)';
    ctx.strokeStyle = `rgb(${ar},${ag},${ab})`;
    ctx.lineWidth = 2.2;
    ctx.fillRect(-12, -12, 24, 24);
    ctx.strokeRect(-12, -12, 24, 24);
    ctx.fillStyle = `rgba(255,255,255,${pulse})`;
    ctx.fillRect(-4, -4, 8, 8);
    ctx.restore();

    // Mysterious cryptic label (never reveals reward before arrival!)
    ctx.font =
      lang === 'fa'
        ? '600 10px "Vazirmatn", "IBM Plex Mono", sans-serif'
        : '600 9px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    const text = t(lang, 'unknown_signal_short');
    const tw = ctx.measureText(text).width + 14;
    ctx.fillStyle = 'rgba(5,5,5,0.86)';
    ctx.fillRect(-tw * 0.5, -46, tw, 16);
    ctx.strokeStyle = `rgba(${ar},${ag},${ab},0.85)`;
    ctx.lineWidth = 1;
    ctx.strokeRect(-tw * 0.5, -46, tw, 16);
    ctx.fillStyle = `rgb(${ar},${ag},${ab})`;
    ctx.fillText(text, 0, -34);

    ctx.restore();
  }

  private drawTransitionWave(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    t: number,
    palette: WorldPalette
  ): void {
    const cx = w * 0.5;
    const cy = h * 0.5;
    const maxR = Math.hypot(cx, cy) * 1.15;
    const r = t * maxR;
    const alpha = Math.sin(t * Math.PI) * 0.58;
    const [br, bg, bb] = palette.bgBright;
    ctx.save();
    const grad = ctx.createRadialGradient(cx, cy, Math.max(0, r - 90), cx, cy, r + 40);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(0.65, `rgba(${br},${bg},${bb},${alpha})`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = `rgba(${br},${bg},${bb},${alpha * 0.9})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  private drawObjective(
    ctx: CanvasRenderingContext2D,
    obj: WorldObjective,
    time: number,
    isNearest: boolean,
    isTitleMode: boolean,
    palette: WorldPalette,
    lang: Language
  ): void {
    const [cr, cg, cb] = palette.coreRgb;
    const coreColor = `rgb(${cr},${cg},${cb})`;
    const bob = Math.sin(time * 2.4 + obj.pulsePhase) * 3;
    const pulse = 0.72 + Math.sin(time * 4 + obj.pulsePhase) * 0.28;
    ctx.save();
    ctx.translate(obj.x, obj.y + bob);

    // Expanding broadcast ring
    const ring = (time * 0.65 + obj.pulsePhase) % 1;
    const ringRad = obj.kind === ObjectiveKind.TRANSMITTER ? 28 + ring * 58 : 18 + ring * 36;
    ctx.strokeStyle = obj.active
      ? `rgba(${cr},${cg},${cb},${(1 - ring) * 0.85})`
      : `rgba(140,140,140,${(1 - ring) * 0.4})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, ringRad, 0, Math.PI * 2);
    ctx.stroke();

    if (obj.kind === ObjectiveKind.SIGNAL_CORE) {
      // Glowing rotating core cube with dark contrast frame
      ctx.fillStyle = 'rgba(5,5,5,0.9)';
      ctx.strokeStyle = coreColor;
      ctx.lineWidth = 2.2;
      ctx.save();
      ctx.rotate(time * 1.1 + obj.pulsePhase);
      ctx.fillRect(-13, -13, 26, 26);
      ctx.strokeRect(-13, -13, 26, 26);
      ctx.fillStyle = `rgba(${cr},${cg},${cb},${pulse})`;
      ctx.fillRect(-5, -5, 10, 10);
      ctx.restore();
    } else if (obj.kind === ObjectiveKind.TRANSMITTER) {
      // Tall broadcast tower silhouette
      ctx.fillStyle = 'rgba(5,5,5,0.92)';
      ctx.strokeStyle = obj.active ? coreColor : '#888888';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Antenna mast
      ctx.strokeStyle = obj.active ? '#ffffff' : '#999999';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-10, 14);
      ctx.lineTo(0, -18);
      ctx.lineTo(10, 14);
      ctx.moveTo(-6, 4);
      ctx.lineTo(6, 4);
      ctx.stroke();

      ctx.fillStyle = obj.active ? '#ffffff' : '#777777';
      ctx.beginPath();
      ctx.arc(0, -18, 4.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (obj.kind === ObjectiveKind.LOST_BEACON) {
      ctx.fillStyle = 'rgba(5,5,5,0.9)';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 6, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
    } else if (obj.kind === ObjectiveKind.ANOMALY) {
      ctx.strokeStyle = '#e03131';
      ctx.lineWidth = 2;
      ctx.save();
      ctx.rotate(-time * 1.6);
      ctx.strokeRect(-14, -14, 28, 28);
      ctx.rotate(Math.PI / 4);
      ctx.strokeStyle = '#ffffff';
      ctx.strokeRect(-11, -11, 22, 22);
      ctx.restore();
    } else {
      // MISSION_FRAGMENT
      ctx.fillStyle = 'rgba(5,5,5,0.9)';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -14);
      ctx.lineTo(12, 0);
      ctx.lineTo(0, 14);
      ctx.lineTo(-12, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-3, -3, 6, 6);
    }

    // Crisp world-space label & [E] prompt when player is close
    if (!isTitleMode) {
      ctx.font =
        lang === 'fa'
          ? '600 11px "Vazirmatn", "IBM Plex Mono", sans-serif'
          : '600 10px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      const label = isNearest
        ? obj.kind === ObjectiveKind.TRANSMITTER
          ? t(lang, 'canvas_activate')
          : obj.kind === ObjectiveKind.SIGNAL_CORE
            ? t(lang, 'canvas_collect_core')
            : t(lang, 'canvas_inspect')
        : getLocalizedObjectiveLabel(obj.kind, lang);
      const w = ctx.measureText(label).width + 14;
      ctx.fillStyle = 'rgba(5,5,5,0.88)';
      ctx.fillRect(-w * 0.5, -43, w, 17);
      if (isNearest) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.strokeRect(-w * 0.5, -43, w, 17);
      }
      ctx.fillStyle = isNearest ? '#ffffff' : '#d4d4d4';
      ctx.fillText(label, 0, -30);
    }
    ctx.restore();
  }

  /**
   * 35% LARGER HUMANOID (~42px wide x ~56px tall) CONSTRUCTED ENTIRELY
   * FROM ANIMATED MONOCHROMATIC STATIC PARTICLES.
   * No plain solid sprite — head, torso, arms, hands, legs, and feet are
   * synthesized from hundreds of flickering noise particles that genuinely
   * dissolve into the background TV snow when stopping.
   */
  private drawPlayer(
    ctx: CanvasRenderingContext2D,
    p: Player,
    time: number,
    isTitleMode: boolean,
    palette: WorldPalette
  ): void {
    const [pr, pg, pb] = palette.playerRgb;
    const [mr, mg, mb] = palette.bgMid;
    const [br, bg, bb] = palette.bgBright;
    const vis = p.visibility;
    const speedMag = Math.hypot(p.vx, p.vy);
    const runRatio = clamp(speedMag / 150, 0, 1.25);

    ctx.save();
    ctx.translate(p.x, p.y);

    // Anti-camping static instability ring
    if (p.campStage >= 1 && !isTitleMode) {
      const stageAlpha = 0.34 + p.campStage * 0.14;
      const isDanger = p.campStage >= 3;
      ctx.save();
      ctx.strokeStyle = isDanger
        ? `rgba(224,49,49,${stageAlpha})`
        : `rgba(10,10,10,${stageAlpha})`;
      ctx.lineWidth = isDanger ? 2.2 : 1.5;
      ctx.setLineDash([5, 6]);
      ctx.lineDashOffset = -time * (20 + p.campStage * 16);
      ctx.beginPath();
      ctx.arc(0, 0, 32 + p.campStage * 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Active Static Cell shield ring
    if (p.shieldCharges > 0 && !isTitleMode) {
      ctx.strokeStyle = 'rgba(0,0,0,0.65)';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, -2, 32, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, -2, 32, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.scale(p.squashX, p.squashY);

    // Articulated humanoid dimensions (~42px wide x ~56px tall)
    const bob = p.moving ? Math.sin(p.stepPhase * 2) * 2.1 : Math.sin(time * 2.5) * 0.9;
    const armSwing = p.moving ? Math.sin(p.stepPhase) * 9.5 * runRatio : Math.sin(time * 1.8) * 1.1;
    const legSwing = p.moving ? Math.sin(p.stepPhase) * 9.0 * runRatio : 0;
    const disperse = Math.pow(1 - vis, 1.35); // smooth particle scattering into snow when hiding
    const turbulence =
      (p.inDistortion || p.glitchDisrupted > 0.05 ? 4.2 : 0.7) + runRatio * 1.6;

    // Slight dark anchor cloud only when visible so particle humanoid reads sharply over bright TV snow
    if (vis > 0.14) {
      const halo = ctx.createRadialGradient(0, -2 + bob, 4, 0, -2 + bob, 32);
      halo.addColorStop(0, `rgba(0,0,0,${vis * 0.56})`);
      halo.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, -2 + bob, 32, 0, Math.PI * 2);
      ctx.fill();
    }

    // Fast deterministic per-frame jitter generator for crisp static flicker
    let s = (Math.floor(time * 28) * 0x9e3779b1) | 0;
    const rnd = () => {
      s ^= s << 13;
      s ^= s >>> 17;
      s ^= s << 5;
      return (s >>> 0) / 4294967296;
    };

    // Helper: fill a limb/capsule region with animated white/gray/black static noise particles
    const drawNoiseSegment = (
      x1: number,
      y1: number,
      x2: number,
      y2: number,
      halfWidth: number,
      count: number
    ) => {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const len = Math.max(1, Math.hypot(dx, dy));
      const nx = -dy / len;
      const ny = dx / len;
      for (let i = 0; i < count; i++) {
        const u = rnd();
        const v = (rnd() - 0.5) * 2 * halfWidth;
        const jx = (rnd() - 0.5) * turbulence + (rnd() - 0.5) * disperse * 34;
        const jy = (rnd() - 0.5) * turbulence + (rnd() - 0.5) * disperse * 34;
        const px = x1 + dx * u + nx * v + jx;
        const py = y1 + dy * u + ny * v + jy;

        const shadePick = rnd();
        const alpha = isTitleMode ? vis * 0.85 : clamp(vis * 0.95 + 0.04, 0.04, 0.98);
        if (vis < 0.12) {
          // Fully hidden: blend directly into current Frequency World's colored TV snow
          const t = rnd();
          const hr = Math.round(mr + (br - mr) * t);
          const hg = Math.round(mg + (bg - mg) * t);
          const hb = Math.round(mb + (bb - mb) * t);
          ctx.fillStyle = `rgba(${hr},${hg},${hb},${alpha * 0.62})`;
        } else if (p.glitchDisrupted > 0.25 && shadePick > 0.88) {
          ctx.fillStyle = `rgba(224,49,49,${alpha})`;
        } else if (shadePick > 0.42) {
          const k = 0.82 + rnd() * 0.18;
          ctx.fillStyle = `rgba(${Math.round(pr * k)},${Math.round(pg * k)},${Math.round(pb * k)},${alpha})`;
        } else if (shadePick > 0.18) {
          const k = 0.42 + rnd() * 0.28;
          ctx.fillStyle = `rgba(${Math.round(pr * k)},${Math.round(pg * k)},${Math.round(pb * k)},${alpha})`;
        } else {
          ctx.fillStyle = `rgba(8,8,8,${alpha * 0.92})`;
        }
        const sz = rnd() > 0.68 ? 2.4 : 1.7;
        ctx.fillRect(px, py, sz, sz);
      }
    };

    const drawNoiseCircle = (cx: number, cy: number, radius: number, count: number) => {
      for (let i = 0; i < count; i++) {
        const a = rnd() * Math.PI * 2;
        const r = Math.sqrt(rnd()) * radius;
        const jx = (rnd() - 0.5) * turbulence + (rnd() - 0.5) * disperse * 32;
        const jy = (rnd() - 0.5) * turbulence + (rnd() - 0.5) * disperse * 32;
        const px = cx + Math.cos(a) * r + jx;
        const py = cy + Math.sin(a) * r + jy;
        const shadePick = rnd();
        const alpha = isTitleMode ? vis * 0.85 : clamp(vis * 0.96 + 0.04, 0.04, 0.98);
        if (vis < 0.12) {
          const t = rnd();
          const hr = Math.round(mr + (br - mr) * t);
          const hg = Math.round(mg + (bg - mg) * t);
          const hb = Math.round(mb + (bb - mb) * t);
          ctx.fillStyle = `rgba(${hr},${hg},${hb},${alpha * 0.62})`;
        } else if (shadePick > 0.36) {
          const k = 0.85 + rnd() * 0.15;
          ctx.fillStyle = `rgba(${Math.round(pr * k)},${Math.round(pg * k)},${Math.round(pb * k)},${alpha})`;
        } else if (shadePick > 0.15) {
          const k = 0.45 + rnd() * 0.28;
          ctx.fillStyle = `rgba(${Math.round(pr * k)},${Math.round(pg * k)},${Math.round(pb * k)},${alpha})`;
        } else {
          ctx.fillStyle = `rgba(8,8,8,${alpha * 0.9})`;
        }
        const sz = rnd() > 0.65 ? 2.3 : 1.6;
        ctx.fillRect(px, py, sz, sz);
      }
    };

    // Subtle facing lean
    const lean = Math.cos(p.facingAngle) * (p.moving ? 2.8 : 0.4);

    // Legs & feet (~10..28px down)
    drawNoiseSegment(-5.5, 6 + bob, -6.5 + legSwing * 0.45, 25 + bob - Math.abs(legSwing) * 0.2, 3.6, 36);
    drawNoiseSegment(-6.5 + legSwing * 0.45, 25 + bob, -6.5 + legSwing * 0.55 + lean, 28 + bob, 2.8, 12);
    drawNoiseSegment(5.5, 6 + bob, 6.5 - legSwing * 0.45, 25 + bob - Math.abs(legSwing) * 0.2, 3.6, 36);
    drawNoiseSegment(6.5 - legSwing * 0.45, 25 + bob, 6.5 - legSwing * 0.55 + lean, 28 + bob, 2.8, 12);

    // Torso & shoulders (~-13..8px)
    drawNoiseSegment(0, -13 + bob, 0, 7 + bob, 9.8, 92);
    drawNoiseSegment(-12, -11 + bob, 12, -11 + bob, 3.6, 28);

    // Left arm & hand
    drawNoiseSegment(-13, -11 + bob, -17 - armSwing * 0.45, 3 + bob, 2.9, 26);
    drawNoiseCircle(-17.5 - armSwing * 0.52, 5 + bob, 2.6, 9);

    // Right arm & hand
    drawNoiseSegment(13, -11 + bob, 17 + armSwing * 0.45, 3 + bob, 2.9, 26);
    drawNoiseCircle(17.5 + armSwing * 0.52, 5 + bob, 2.6, 9);

    // Head (~-22px center, total height ~56px from -29 to +28)
    drawNoiseCircle(lean * 0.6, -22 + bob, 7.6, 48);

    // Subtle crisp central core glow when emerging/visible
    if (vis > 0.22) {
      ctx.fillStyle = `rgba(255,255,255,${vis * 0.8})`;
      ctx.fillRect(-2, -4 + bob, 4, 4);
    }

    ctx.restore();
  }

  private drawEnemy(
    ctx: CanvasRenderingContext2D,
    e: Enemy,
    time: number,
    player: Player,
    isTitleMode: boolean,
    isTutorialMode: boolean,
    isTargeted: boolean,
    enemyAccent: string,
    lang: Language
  ): void {
    ctx.save();
    ctx.translate(e.x + e.glitchOffsetX, e.y + e.glitchOffsetY);

    // ENEMY SPAWN ASSEMBLY: static particles converge inward
    if (e.spawnProgress < 1) {
      const p = e.spawnProgress;
      const count = 32;
      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2 + time * 1.8;
        const rad = (1 - p) * 62 + Math.sin(i * 4.3 + time * 12) * 6;
        const px = Math.cos(ang) * rad;
        const py = Math.sin(ang) * rad;
        ctx.fillStyle = i % 3 === 0 ? enemyAccent : '#050505';
        ctx.fillRect(px - 1.5, py - 1.5, 3, 3);
      }
      ctx.globalAlpha = p * p;
    }

    const isAlert =
      e.state === EnemyState.DETECT || e.state === EnemyState.CHASE || e.alertLevel > 0.72;
    const isSuspicious =
      e.state === EnemyState.SUSPICIOUS ||
      e.state === EnemyState.INVESTIGATE ||
      e.state === EnemyState.SEARCH;
    const dToPlayer = Math.hypot(e.x - player.x, e.y - player.y);

    let alpha = e.type === EnemyType.PHANTOM ? Math.max(e.phaseAlpha, e.pulseReveal) : 1;
    if (e.pulseReveal > 0.1) alpha = Math.max(alpha, 0.95);
    if (isTitleMode) alpha *= 0.72;
    ctx.globalAlpha *= clamp(alpha, 0.16, 1);

    // EXACT DIRECTIONAL FOV CONE FEEDBACK
    // Shown when nearby, selected/hovered, suspicious, detected, Watcher, or in Tutorial
    const showCone =
      !isTitleMode &&
      (isTutorialMode ||
        e.type === EnemyType.WATCHER ||
        isAlert ||
        isSuspicious ||
        dToPlayer < 330 ||
        e.stealthValid ||
        isTargeted);
    if (showCone) {
      const coneRange = e.detectionRange;
      const halfFov = e.fov * 0.5;
      const coneGrad = ctx.createRadialGradient(0, 0, 12, 0, 0, coneRange);
      if (isAlert) {
        coneGrad.addColorStop(0, `rgba(224,49,49,${0.32 + e.alertLevel * 0.16})`);
        coneGrad.addColorStop(1, 'rgba(224,49,49,0)');
      } else if (isSuspicious) {
        coneGrad.addColorStop(0, 'rgba(240,188,80,0.28)');
        coneGrad.addColorStop(1, 'rgba(240,188,80,0)');
      } else {
        coneGrad.addColorStop(
          0,
          e.type === EnemyType.WATCHER || isTutorialMode
            ? 'rgba(0,0,0,0.44)'
            : 'rgba(0,0,0,0.24)'
        );
        coneGrad.addColorStop(1, 'rgba(0,0,0,0)');
      }
      ctx.fillStyle = coneGrad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, coneRange, e.angle - halfFov, e.angle + halfFov);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = isAlert
        ? 'rgba(224,49,49,0.78)'
        : isSuspicious
          ? 'rgba(240,188,80,0.68)'
          : isTutorialMode
            ? 'rgba(255,255,255,0.44)'
            : 'rgba(255,255,255,0.2)';
      ctx.lineWidth = isAlert || isSuspicious || isTutorialMode ? 1.25 : 0.9;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(e.angle - halfFov) * coneRange, Math.sin(e.angle - halfFov) * coneRange);
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(e.angle + halfFov) * coneRange, Math.sin(e.angle + halfFov) * coneRange);
      ctx.stroke();

      // Subtle outer arc only when suspicious, detected, or in tutorial
      if (isAlert || isSuspicious || isTutorialMode || isTargeted) {
        ctx.beginPath();
        ctx.arc(0, 0, coneRange, e.angle - halfFov, e.angle + halfFov);
        ctx.stroke();
      }
    }

    // STEALTH EXECUTION HIGHLIGHT: subtle pulsing white outline when player is in valid rear blind zone
    if (!isTitleMode && (e.stealthValid || isTargeted)) {
      const pulse = 0.72 + Math.sin(time * 8) * 0.28;
      ctx.save();
      ctx.strokeStyle = `rgba(255,255,255,${pulse})`;
      ctx.lineWidth = isTargeted ? 2.4 : 1.7;
      ctx.beginPath();
      ctx.arc(0, 0, 26 + (isTargeted ? 3 : 0), 0, Math.PI * 2);
      ctx.stroke();

      // Rear execute bracket arc
      ctx.rotate(e.angle + Math.PI);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, 32, -0.55, 0.55);
      ctx.stroke();
      ctx.restore();
    }

    // Elite hunter crest
    if (e.isElite) {
      ctx.save();
      ctx.rotate(time * 0.7);
      ctx.strokeStyle = '#e03131';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(-22, -22, 44, 44);
      ctx.restore();
    }

    const stroke =
      isAlert || e.glitchCharging
        ? '#e03131'
        : isSuspicious
          ? '#f0bc50'
          : e.isElite
            ? '#ffffff'
            : enemyAccent;
    const scaleBoost = e.isElite ? 1.18 : 1;

    ctx.save();
    ctx.scale(scaleBoost, scaleBoost);

    if (e.type === EnemyType.SEEKER) {
      ctx.save();
      ctx.rotate(e.angle);
      ctx.fillStyle = '#050505';
      ctx.strokeStyle = stroke;
      ctx.lineWidth = isAlert ? 2.5 : 2;
      ctx.beginPath();
      ctx.moveTo(21, 0);
      ctx.lineTo(-4, 14);
      ctx.lineTo(-16, 0);
      ctx.lineTo(-4, -14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Clear facing visor
      ctx.fillStyle = isAlert ? '#e03131' : '#ffffff';
      ctx.fillRect(4, -5, 8, 10);
      ctx.restore();
    } else if (e.type === EnemyType.LISTENER) {
      const pulse = (time * 1.4 + e.id) % 1;
      ctx.fillStyle = '#050505';
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Directional dish notch showing exact facing direction
      ctx.save();
      ctx.rotate(e.angle);
      ctx.fillStyle = isAlert ? '#e03131' : '#ffffff';
      ctx.beginPath();
      ctx.moveTo(18, 0);
      ctx.lineTo(8, -6);
      ctx.lineTo(8, 6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      for (let k = 0; k < 2; k++) {
        const rr = 18 + ((pulse + k * 0.5) % 1) * 16;
        const a = (1 - (rr - 18) / 16) * 0.72;
        ctx.strokeStyle = isAlert ? `rgba(224,49,49,${a})` : `rgba(5,5,5,${a * 0.75})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, rr, -0.7 + e.angle, 0.7 + e.angle);
        ctx.stroke();
      }
    } else if (e.type === EnemyType.WATCHER) {
      ctx.fillStyle = '#050505';
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, 19, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.save();
      ctx.rotate(e.angle);
      ctx.fillStyle = isAlert ? '#e03131' : '#ffffff';
      ctx.beginPath();
      ctx.ellipse(5, 0, 4.5, 8.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#050505';
      ctx.beginPath();
      ctx.arc(6.5, 0, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (e.type === EnemyType.PHANTOM) {
      ctx.save();
      ctx.rotate(e.angle);
      for (let g = 2; g >= 0; g--) {
        const ox = -g * 4.5;
        ctx.fillStyle = g === 0 ? 'rgba(5,5,5,0.9)' : 'rgba(5,5,5,0.22)';
        ctx.strokeStyle = g === 0 ? stroke : `rgba(255,255,255,${0.3 / (g + 0.4)})`;
        ctx.lineWidth = g === 0 ? 2 : 1;
        ctx.beginPath();
        ctx.moveTo(ox + 16, 0);
        ctx.lineTo(ox - 8, -12);
        ctx.lineTo(ox - 4, 0);
        ctx.lineTo(ox - 8, 12);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = isAlert ? '#e03131' : '#ffffff';
      ctx.fillRect(6, -3, 4, 6);
      ctx.restore();
    } else if (e.type === EnemyType.GLITCH) {
      const s = e.glitchCharging ? 1.25 + Math.sin(time * 40) * 0.2 : 1;
      ctx.save();
      ctx.rotate(e.angle);
      ctx.scale(s, s);
      ctx.fillStyle = '#050505';
      ctx.strokeStyle = e.glitchCharging || isAlert ? '#e03131' : '#ffffff';
      ctx.lineWidth = 2.2;
      ctx.fillRect(-14, -14, 28, 28);
      ctx.strokeRect(-14, -14, 28, 28);

      // Facing bar
      ctx.fillStyle = '#e03131';
      ctx.fillRect(6, -6, 6, 12);
      ctx.restore();
    }

    ctx.restore(); // exit scaleBoost

    // Crisp alert / stealth-kill prompt over dark backing
    if (!isTitleMode) {
      if (e.state === EnemyState.DETECT || e.state === EnemyState.CHASE) {
        ctx.fillStyle = '#050505';
        ctx.fillRect(-8, -42, 16, 17);
        ctx.fillStyle = '#e03131';
        ctx.font = '700 14px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(e.state === EnemyState.DETECT ? '?' : '!', 0, -29);
      } else if (e.stealthValid || isTargeted) {
        const label = t(lang, isTargeted ? 'canvas_approaching' : 'canvas_execute');
        ctx.font =
          lang === 'fa'
            ? '600 10px "Vazirmatn", "IBM Plex Mono", sans-serif'
            : '600 9px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        const bw = Math.max(60, ctx.measureText(label).width + 12);
        ctx.fillStyle = 'rgba(5,5,5,0.9)';
        ctx.fillRect(-bw * 0.5, -49, bw, 16);
        ctx.fillStyle = '#ffffff';
        ctx.fillText(label, 0, -37);
      } else if (isSuspicious) {
        ctx.fillStyle = 'rgba(5,5,5,0.88)';
        ctx.fillRect(-7, -38, 14, 16);
        ctx.fillStyle = '#f0bc50';
        ctx.font = '700 12px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('?', 0, -26);
      }
    }

    // Frost Seeker / Solar Watcher charging ring telegraph (readable warning before ability fires)
    if (!isTitleMode && (e.abilityCharge ?? 0) > 0.02) {
      const chargeCol =
        e.specialRole === 'frost_seeker'
          ? 'rgba(124,232,255,0.92)'
          : e.specialRole === 'solar_watcher'
            ? 'rgba(255,198,84,0.95)'
            : 'rgba(255,255,255,0.75)';
      ctx.strokeStyle = chargeCol;
      ctx.lineWidth = 2.4;
      const chargeR = 24 + (1 - Math.min(1, e.abilityCharge ?? 0)) * 22;
      ctx.beginPath();
      ctx.arc(0, 0, chargeR, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (!isTitleMode && e.pulseReveal > 0.2) {
      const d = Math.hypot(e.x - player.x, e.y - player.y);
      if (d > 140) {
        ctx.strokeStyle = `rgba(255,255,255,${e.pulseReveal * 0.85})`;
        ctx.lineWidth = 1.4;
        ctx.strokeRect(-24, -24, 48, 48);
      }
    }

    ctx.restore();

    // Mimic temporary visual decoy & Phantom spatial echo (drawn in world-space)
    if (!isTitleMode && (e.decoyAlpha ?? 0) > 0.05 && e.decoyX !== undefined && e.decoyY !== undefined) {
      ctx.save();
      ctx.globalAlpha = (e.decoyAlpha ?? 0) * 0.65;
      ctx.translate(e.decoyX, e.decoyY);
      ctx.strokeStyle = '#f08ce8';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, 14 + Math.sin(time * 8) * 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    if (!isTitleMode && (e.echoAlpha ?? 0) > 0.05 && e.echoX !== undefined && e.echoY !== undefined) {
      ctx.save();
      ctx.globalAlpha = (e.echoAlpha ?? 0) * 0.58;
      ctx.translate(e.echoX, e.echoY);
      ctx.strokeStyle = '#6ef5a4';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawParticles(
    ctx: CanvasRenderingContext2D,
    particles: Particle[],
    tintRgb: [number, number, number]
  ): void {
    ctx.save();
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      if (!p.active) continue;
      const ratio = 1 - p.life / p.maxLife;
      if (p.red) {
        ctx.fillStyle = `rgba(224,49,49,${p.alpha * ratio})`;
      } else {
        const k = p.shade / 255;
        const r = Math.round(tintRgb[0] * k);
        const g = Math.round(tintRgb[1] * k);
        const b = Math.round(tintRgb[2] * k);
        ctx.fillStyle = `rgba(${r},${g},${b},${p.alpha * ratio})`;
      }
      ctx.fillRect(p.x - p.size * 0.5, p.y - p.size * 0.5, p.size, p.size);
    }
    ctx.restore();
  }

  private drawInterference(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    time: number,
    fx: number,
    storm: number,
    glitchBurst: number,
    reducedFlashing: boolean
  ): void {
    ctx.save();
    const count = reducedFlashing ? 1 : Math.floor(2 + storm * 6 + glitchBurst * 10);
    for (let i = 0; i < count; i++) {
      if (Math.random() > 0.4 + storm * 0.4 + glitchBurst) continue;
      const sy = Math.random() * h;
      const sw = 90 + Math.random() * (w * 0.65);
      const sx = Math.random() * (w - sw * 0.4);
      ctx.fillStyle =
        Math.random() < 0.72
          ? `rgba(255,255,255,${(0.22 + storm * 0.3 + glitchBurst * 0.35) * fx})`
          : `rgba(0,0,0,${(0.32 + storm * 0.25) * fx})`;
      ctx.fillRect(sx, sy, sw, Math.random() < 0.75 ? 1.5 : 3);
    }
    // Slow vertical sync hum line
    const syncY = (time * 90) % h;
    ctx.fillStyle = `rgba(255,255,255,${0.06 * fx})`;
    ctx.fillRect(0, syncY, w, 12);
    ctx.restore();
  }

  private drawVignette(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    danger: number,
    campStage: number,
    time: number,
    fx: number
  ): void {
    const rad = Math.max(w, h) * 0.72;
    const g = ctx.createRadialGradient(w * 0.5, h * 0.5, rad * 0.36, w * 0.5, h * 0.5, rad);
    const edgeDark = 0.42 + fx * 0.28;
    const redPulse =
      danger > 0.18 || campStage >= 3
        ? clamp(
            (danger * 0.36 + (campStage >= 3 ? (campStage - 2) * 0.12 : 0)) *
              (0.75 + Math.sin(time * 7) * 0.25),
            0,
            0.5
          )
        : 0;

    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.74, `rgba(0,0,0,${edgeDark * 0.28})`);
    if (redPulse > 0.02) {
      g.addColorStop(1, `rgba(160,18,18,${clamp(edgeDark * 0.65 + redPulse, 0, 0.88)})`);
    } else {
      g.addColorStop(1, `rgba(0,0,0,${edgeDark})`);
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }

  private applyScreenTear(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    slices: number,
    strength: number
  ): void {
    if (!this.offTearCtx) return;
    if (this.offTearCanvas.width !== w || this.offTearCanvas.height !== 26) {
      this.offTearCanvas.width = w;
      this.offTearCanvas.height = 26;
    }
    for (let i = 0; i < slices; i++) {
      const sh = 6 + Math.floor(Math.random() * 14);
      const sy = Math.floor(Math.random() * (h - sh));
      const shift = Math.floor((Math.random() - 0.5) * (22 + strength * 40));
      this.offTearCtx.clearRect(0, 0, w, 26);
      this.offTearCtx.drawImage(ctx.canvas, 0, sy, w, sh, 0, 0, w, sh);
      ctx.drawImage(this.offTearCanvas, 0, 0, w, sh, shift, sy, w, sh);
    }
  }
}
