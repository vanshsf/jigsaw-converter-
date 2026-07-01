import { chooseGrid, createSeededRandom, drawImageToCanvas, makeCanvas } from './utils.js';

export function buildPiecePath(ctx, pieceWidth, pieceHeight, margin, edges, tabSize) {
  const w = pieceWidth;
  const h = pieceHeight;
  const m = margin;
  const t = tabSize;
  const cx = w / 2;
  const cy = h / 2;

  ctx.beginPath();
  ctx.moveTo(m, m);

  // Top edge, positive value means a tab outward, negative means blank inward.
  if (edges.top === 0) {
    ctx.lineTo(m + w, m);
  } else {
    ctx.lineTo(m + w * 0.34, m);
    ctx.bezierCurveTo(m + w * 0.37, m - edges.top * t * 0.74, m + w * 0.48, m - edges.top * t * 0.78, m + cx, m - edges.top * t);
    ctx.bezierCurveTo(m + w * 0.52, m - edges.top * t * 0.78, m + w * 0.63, m - edges.top * t * 0.74, m + w * 0.66, m);
    ctx.lineTo(m + w, m);
  }

  // Right edge.
  if (edges.right === 0) {
    ctx.lineTo(m + w, m + h);
  } else {
    ctx.lineTo(m + w, m + h * 0.34);
    ctx.bezierCurveTo(m + w + edges.right * t * 0.74, m + h * 0.37, m + w + edges.right * t * 0.78, m + h * 0.48, m + w + edges.right * t, m + cy);
    ctx.bezierCurveTo(m + w + edges.right * t * 0.78, m + h * 0.52, m + w + edges.right * t * 0.74, m + h * 0.63, m + w, m + h * 0.66);
    ctx.lineTo(m + w, m + h);
  }

  // Bottom edge.
  if (edges.bottom === 0) {
    ctx.lineTo(m, m + h);
  } else {
    ctx.lineTo(m + w * 0.66, m + h);
    ctx.bezierCurveTo(m + w * 0.63, m + h + edges.bottom * t * 0.74, m + w * 0.52, m + h + edges.bottom * t * 0.78, m + cx, m + h + edges.bottom * t);
    ctx.bezierCurveTo(m + w * 0.48, m + h + edges.bottom * t * 0.78, m + w * 0.37, m + h + edges.bottom * t * 0.74, m + w * 0.34, m + h);
    ctx.lineTo(m, m + h);
  }

  // Left edge.
  if (edges.left === 0) {
    ctx.lineTo(m, m);
  } else {
    ctx.lineTo(m, m + h * 0.66);
    ctx.bezierCurveTo(m - edges.left * t * 0.74, m + h * 0.63, m - edges.left * t * 0.78, m + h * 0.52, m - edges.left * t, m + cy);
    ctx.bezierCurveTo(m - edges.left * t * 0.78, m + h * 0.48, m - edges.left * t * 0.74, m + h * 0.37, m, m + h * 0.34);
    ctx.lineTo(m, m);
  }
  ctx.closePath();
}

function buildPieceCache(piece, sourceCanvas, qualityScale = 1) {
  const scale = qualityScale;
  const off = makeCanvas((piece.w + piece.margin * 2) * scale, (piece.h + piece.margin * 2) * scale);
  const ctx = off.getContext('2d');
  ctx.save();
  ctx.scale(scale, scale);

  buildPiecePath(ctx, piece.w, piece.h, piece.margin, piece.edges, piece.tabSize);
  ctx.clip();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(sourceCanvas, piece.margin - piece.correctX, piece.margin - piece.correctY);

  ctx.restore();
  ctx.save();
  ctx.scale(scale, scale);
  buildPiecePath(ctx, piece.w, piece.h, piece.margin, piece.edges, piece.tabSize);
  ctx.strokeStyle = 'rgba(255,255,255,0.48)';
  ctx.lineWidth = 1.25;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.lineWidth = 0.8;
  ctx.stroke();
  ctx.restore();

  piece.cache = off;
  piece.cacheScale = scale;
}

export class PuzzleGenerator {
  static create({ image, imageDataUrl, targetPieces, difficulty, fitMode, imageRotation, options }) {
    const imageAspect = (image.naturalWidth || image.width) / Math.max(1, (image.naturalHeight || image.height));
    const boardW = 1200;
    const boardH = Math.round(Math.max(620, Math.min(920, boardW / imageAspect)));
    const grid = chooseGrid(Number(targetPieces), boardW / boardH);
    const cols = grid.cols;
    const rows = grid.rows;
    const pieceCount = cols * rows;
    const pieceW = boardW / cols;
    const pieceH = boardH / rows;
    const tabSize = Math.max(4, Math.min(pieceW, pieceH) * 0.26);
    const margin = Math.ceil(tabSize * 1.08 + 3);
    const seed = options?.seed ?? Math.floor(Date.now() % 2147483647);
    const random = createSeededRandom(seed);

    const sourceCanvas = makeCanvas(boardW, boardH);
    const sourceCtx = sourceCanvas.getContext('2d', { alpha: false });
    drawImageToCanvas(sourceCtx, image, boardW, boardH, fitMode, imageRotation);

    const connectors = [];
    const pieces = [];
    let z = 1;
    const scatter = difficulty.scatter;
    for (let row = 0; row < rows; row++) {
      connectors[row] = [];
      for (let col = 0; col < cols; col++) {
        const top = row === 0 ? 0 : -connectors[row - 1][col].bottom;
        const left = col === 0 ? 0 : -connectors[row][col - 1].right;
        const right = col === cols - 1 ? 0 : (random() > 0.5 ? 1 : -1);
        const bottom = row === rows - 1 ? 0 : (random() > 0.5 ? 1 : -1);
        const edges = { top, right, bottom, left };
        connectors[row][col] = edges;

        const correctX = col * pieceW;
        const correctY = row * pieceH;
        const outside = random() > 0.46;
        let x;
        let y;
        if (outside) {
          const side = Math.floor(random() * 4);
          if (side === 0) { x = -scatter * (0.6 + random()); y = random() * boardH; }
          else if (side === 1) { x = boardW + scatter * random(); y = random() * boardH; }
          else if (side === 2) { x = random() * boardW; y = -scatter * (0.5 + random()); }
          else { x = random() * boardW; y = boardH + scatter * random(); }
        } else {
          x = random() * boardW;
          y = random() * boardH;
        }

        const rotSteps = difficulty.rotationEnabled ? Math.floor(random() * 4) : 0;
        const piece = {
          id: row * cols + col,
          row,
          col,
          w: pieceW,
          h: pieceH,
          margin,
          tabSize,
          correctX,
          correctY,
          x,
          y,
          rot: rotSteps * 90,
          groupId: row * cols + col,
          edges,
          isEdge: row === 0 || col === 0 || row === rows - 1 || col === cols - 1,
          z: z++,
          pulseUntil: 0,
          cache: null,
          cacheScale: 1
        };
        const cacheScale = pieceCount <= 250 ? 2 : pieceCount <= 900 ? 1.35 : 1;
        buildPieceCache(piece, sourceCanvas, cacheScale);
        pieces.push(piece);
      }
    }

    return {
      seed,
      imageDataUrl,
      sourceCanvas,
      sourceDataUrl: sourceCanvas.toDataURL('image/jpeg', 0.92),
      boardW,
      boardH,
      cols,
      rows,
      pieceW,
      pieceH,
      targetPieces,
      pieceCount,
      pieces
    };
  }
}
