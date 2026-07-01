import { buildPiecePath } from './puzzleGenerator.js';
import { clamp, roundRect } from './utils.js';

export class Renderer {
  constructor(canvas, state) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: true });
    this.hitCanvas = document.createElement('canvas');
    this.hitCtx = this.hitCanvas.getContext('2d');
    this.state = state;
    this.dpr = Math.max(1, Math.min(2.5, window.devicePixelRatio || 1));
    this.width = 1;
    this.height = 1;
    this.view = { x: 80, y: 80, scale: 0.7 };
    this.dirty = true;
    this.activeGroup = null;
    this.raf = 0;
    this.resize = this.resize.bind(this);
    window.addEventListener('resize', this.resize);
    this.resize();
    this.loop();
  }

  destroy() {
    window.removeEventListener('resize', this.resize);
    cancelAnimationFrame(this.raf);
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.width = Math.max(320, rect.width || window.innerWidth);
    this.height = Math.max(320, rect.height || window.innerHeight);
    this.dpr = Math.max(1, Math.min(2.5, window.devicePixelRatio || 1));
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.hitCanvas.width = 2;
    this.hitCanvas.height = 2;
    this.requestRender();
  }

  loop() {
    if (this.dirty) this.render();
    this.raf = requestAnimationFrame(() => this.loop());
  }

  requestRender() {
    this.dirty = true;
  }

  resetView() {
    const p = this.state.puzzle;
    if (!p) return;
    const margin = Math.min(120, Math.max(40, Math.min(this.width, this.height) * 0.08));
    const scale = Math.min((this.width - margin * 2) / p.boardW, (this.height - margin * 2) / p.boardH);
    this.view.scale = clamp(scale, 0.12, 2.6);
    this.view.x = (this.width - p.boardW * this.view.scale) / 2;
    this.view.y = (this.height - p.boardH * this.view.scale) / 2;
    this.requestRender();
  }

  screenToWorld(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    return {
      x: (sx - this.view.x) / this.view.scale,
      y: (sy - this.view.y) / this.view.scale,
      sx,
      sy
    };
  }

  pan(dx, dy) {
    this.view.x += dx;
    this.view.y += dy;
    this.requestRender();
  }

  zoom(factor, screenX = this.width / 2, screenY = this.height / 2) {
    const before = {
      x: (screenX - this.view.x) / this.view.scale,
      y: (screenY - this.view.y) / this.view.scale
    };
    this.view.scale = clamp(this.view.scale * factor, 0.08, 5);
    this.view.x = screenX - before.x * this.view.scale;
    this.view.y = screenY - before.y * this.view.scale;
    this.requestRender();
  }

  getViewportWorldBounds(extra = 220) {
    return {
      left: (-this.view.x) / this.view.scale - extra,
      top: (-this.view.y) / this.view.scale - extra,
      right: (this.width - this.view.x) / this.view.scale + extra,
      bottom: (this.height - this.view.y) / this.view.scale + extra
    };
  }

  pieceRoughlyVisible(piece, bounds) {
    const pad = piece.margin + Math.max(piece.w, piece.h);
    return piece.x + piece.w + pad >= bounds.left &&
      piece.x - pad <= bounds.right &&
      piece.y + piece.h + pad >= bounds.top &&
      piece.y - pad <= bounds.bottom;
  }

  hitTest(worldX, worldY) {
    const p = this.state.puzzle;
    if (!p) return null;
    const sorted = [...p.pieces].sort((a, b) => b.z - a.z);
    for (const piece of sorted) {
      const pad = piece.margin + Math.max(piece.w, piece.h) * 0.45;
      if (worldX < piece.x - pad || worldX > piece.x + piece.w + pad || worldY < piece.y - pad || worldY > piece.y + piece.h + pad) continue;

      let ux = worldX;
      let uy = worldY;
      const angle = -(piece.rot % 360) * Math.PI / 180;
      if (piece.rot % 360 !== 0) {
        const cx = piece.x + piece.w / 2;
        const cy = piece.y + piece.h / 2;
        const dx = worldX - cx;
        const dy = worldY - cy;
        ux = cx + dx * Math.cos(angle) - dy * Math.sin(angle);
        uy = cy + dx * Math.sin(angle) + dy * Math.cos(angle);
      }
      const lx = ux - piece.x + piece.margin;
      const ly = uy - piece.y + piece.margin;
      const ctx = this.hitCtx;
      buildPiecePath(ctx, piece.w, piece.h, piece.margin, piece.edges, piece.tabSize);
      if (ctx.isPointInPath(lx, ly)) return piece;
    }
    return null;
  }

  render() {
    this.dirty = false;
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.width, this.height);
    this.drawScreenBackground(ctx);

    const puzzle = this.state.puzzle;
    if (!puzzle) {
      this.drawEmptyState(ctx);
      return;
    }

    ctx.save();
    ctx.translate(this.view.x, this.view.y);
    ctx.scale(this.view.scale, this.view.scale);
    this.drawWorld(ctx, puzzle);
    ctx.restore();
  }

  drawScreenBackground(ctx) {
    const grad = ctx.createLinearGradient(0, 0, this.width, this.height);
    grad.addColorStop(0, '#060917');
    grad.addColorStop(0.55, '#0b1330');
    grad.addColorStop(1, '#100d26');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.width, this.height);

    ctx.save();
    ctx.globalAlpha = 0.42;
    ctx.strokeStyle = 'rgba(255,255,255,0.055)';
    ctx.lineWidth = 1;
    const spacing = 42;
    const offsetX = (this.view.x * 0.2) % spacing;
    const offsetY = (this.view.y * 0.2) % spacing;
    for (let x = offsetX; x < this.width; x += spacing) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, this.height); ctx.stroke();
    }
    for (let y = offsetY; y < this.height; y += spacing) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(this.width, y); ctx.stroke();
    }
    ctx.restore();
  }

  drawEmptyState(ctx) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = '800 26px system-ui';
    ctx.fillText('Create a puzzle to start playing', this.width / 2, this.height / 2 - 10);
    ctx.fillStyle = 'rgba(255,255,255,0.48)';
    ctx.font = '500 15px system-ui';
    ctx.fillText('Upload an image, choose pieces and difficulty, then build.', this.width / 2, this.height / 2 + 22);
    ctx.restore();
  }

  drawWorld(ctx, puzzle) {
    const { boardW, boardH } = puzzle;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.42)';
    ctx.shadowBlur = 40;
    ctx.shadowOffsetY = 20;
    roundRect(ctx, -16, -16, boardW + 32, boardH + 32, 28);
    ctx.fillStyle = 'rgba(255,255,255,0.045)';
    ctx.fill();
    ctx.restore();

    ctx.save();
    roundRect(ctx, 0, 0, boardW, boardH, 22);
    ctx.fillStyle = 'rgba(4,8,18,0.74)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(115,242,255,0.22)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.clip();
    this.drawBoardGrid(ctx, puzzle);

    const revealActive = performance.now() < this.state.revealUntil;
    const alpha = revealActive ? 0.72 : (this.state.ghostEnabled ? this.state.difficulty.ghostAlpha : 0);
    if (alpha > 0) {
      ctx.globalAlpha = alpha;
      ctx.drawImage(puzzle.sourceCanvas, 0, 0, boardW, boardH);
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    const bounds = this.getViewportWorldBounds();
    const pieces = [...puzzle.pieces].sort((a, b) => a.z - b.z);
    for (const piece of pieces) {
      if (!this.pieceRoughlyVisible(piece, bounds)) continue;
      this.drawPiece(ctx, piece);
    }
  }

  drawBoardGrid(ctx, puzzle) {
    ctx.save();
    ctx.globalAlpha = 0.32;
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1;
    for (let c = 1; c < puzzle.cols; c++) {
      const x = c * puzzle.pieceW;
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, puzzle.boardH); ctx.stroke();
    }
    for (let r = 1; r < puzzle.rows; r++) {
      const y = r * puzzle.pieceH;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(puzzle.boardW, y); ctx.stroke();
    }
    ctx.restore();
  }

  drawPiece(ctx, piece) {
    const now = performance.now();
    const pulse = now < piece.pulseUntil;
    const selected = this.activeGroup != null && this.activeGroup === piece.groupId;
    const cacheW = piece.cache.width / piece.cacheScale;
    const cacheH = piece.cache.height / piece.cacheScale;
    const localX = -piece.w / 2 - piece.margin;
    const localY = -piece.h / 2 - piece.margin;

    ctx.save();
    ctx.translate(piece.x + piece.w / 2, piece.y + piece.h / 2);
    ctx.rotate((piece.rot % 360) * Math.PI / 180);

    if (selected) {
      ctx.save();
      ctx.globalAlpha = 0.22;
      ctx.fillStyle = 'rgba(115,242,255,0.28)';
      ctx.shadowColor = 'rgba(115,242,255,0.55)';
      ctx.shadowBlur = 36;
      roundRect(ctx, localX - 8, localY - 8, cacheW + 16, cacheH + 16, 26);
      ctx.fill();
      ctx.restore();
    }

    if (pulse) {
      ctx.save();
      const t = Math.max(0, (piece.pulseUntil - now) / 420);
      ctx.globalAlpha = 0.16 + t * 0.22;
      ctx.translate(localX, localY);
      ctx.shadowColor = 'rgba(72,255,188,0.75)';
      ctx.shadowBlur = 30;
      buildPiecePath(ctx, piece.w, piece.h, piece.margin, piece.edges, piece.tabSize);
      ctx.fillStyle = 'rgba(72,255,188,0.42)';
      ctx.fill();
      ctx.restore();
    }

    ctx.shadowColor = selected ? 'rgba(115,242,255,0.58)' : pulse ? 'rgba(72,255,188,0.55)' : 'rgba(0,0,0,0.48)';
    ctx.shadowBlur = selected ? 22 : pulse ? 24 : 13;
    ctx.shadowOffsetY = selected ? 12 : 8;
    ctx.drawImage(piece.cache, localX, localY, cacheW, cacheH);

    if (selected || pulse) {
      ctx.save();
      ctx.shadowBlur = 0;
      ctx.translate(localX, localY);
      buildPiecePath(ctx, piece.w, piece.h, piece.margin, piece.edges, piece.tabSize);
      ctx.strokeStyle = selected ? 'rgba(115,242,255,0.9)' : 'rgba(72,255,188,0.7)';
      ctx.lineWidth = selected ? 2.6 : 2;
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

}
