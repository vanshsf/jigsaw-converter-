import { clamp, distance, formatTime } from './utils.js';
import { PuzzleGenerator } from './puzzleGenerator.js';

export const DIFFICULTIES = {
  easy: {
    label: 'Easy',
    snapDistance: 42,
    scatter: 170,
    rotationEnabled: false,
    ghostAlpha: 0.28,
    hints: true,
    edgeSort: true,
    autoAlign: 1,
    copy: 'Relaxed mode: no rotation, wide snap radius, visible ghost image, hints enabled, and friendly sorting helpers.'
  },
  normal: {
    label: 'Normal',
    snapDistance: 30,
    scatter: 240,
    rotationEnabled: false,
    ghostAlpha: 0.18,
    hints: true,
    edgeSort: true,
    autoAlign: 0.8,
    copy: 'Balanced mode: medium snap radius, no forced rotation, ghost image toggle, and standard helper tools.'
  },
  hard: {
    label: 'Hard',
    snapDistance: 22,
    scatter: 320,
    rotationEnabled: true,
    ghostAlpha: 0.10,
    hints: true,
    edgeSort: true,
    autoAlign: 0.55,
    copy: 'Focused mode: optional rotation, tighter snapping, light ghost guidance, and fewer visual assists.'
  },
  expert: {
    label: 'Expert',
    snapDistance: 15,
    scatter: 430,
    rotationEnabled: true,
    ghostAlpha: 0.055,
    hints: false,
    edgeSort: false,
    autoAlign: 0.35,
    copy: 'Serious mode: rotation on, small snap radius, minimal ghosting, hints off by default, and precision play.'
  },
  insane: {
    label: 'Insane',
    snapDistance: 10,
    scatter: 560,
    rotationEnabled: true,
    ghostAlpha: 0.025,
    hints: false,
    edgeSort: false,
    autoAlign: 0.18,
    copy: 'Maximum challenge: rotation on, tiny snap radius, heavy scatter, almost no help, built for high-piece puzzles.'
  }
};

export class GameState extends EventTarget {
  constructor() {
    super();
    this.image = null;
    this.imageDataUrl = '';
    this.imageMeta = null;
    this.fitMode = 'fit';
    this.imageRotation = 0;
    this.targetPieces = 12;
    this.actualPieces = 12;
    this.difficultyKey = 'easy';
    this.rotationOverride = false;
    this.ghostEnabled = true;
    this.timerEnabled = true;
    this.puzzle = null;
    this.moves = 0;
    this.elapsedBeforeStart = 0;
    this.startedAt = 0;
    this.paused = false;
    this.completed = false;
    this.selectedGroup = null;
    this.lastZ = 1000;
    this.revealUntil = 0;
  }

  emit(type, detail = {}) {
    this.dispatchEvent(new CustomEvent(type, { detail }));
  }

  get difficulty() {
    const base = DIFFICULTIES[this.difficultyKey] || DIFFICULTIES.easy;
    return { ...base, rotationEnabled: this.rotationOverride || base.rotationEnabled };
  }

  setImage(image, dataUrl, meta = {}) {
    this.image = image;
    this.imageDataUrl = dataUrl;
    this.imageMeta = meta;
    this.emit('image');
  }

  setTargetPieces(count) {
    this.targetPieces = clamp(Number(count) || 12, 10, 2000);
    this.emit('settings');
  }

  setDifficulty(key) {
    this.difficultyKey = key in DIFFICULTIES ? key : 'easy';
    const diff = DIFFICULTIES[this.difficultyKey];
    this.rotationOverride = diff.rotationEnabled;
    this.ghostEnabled = this.difficultyKey === 'easy' || this.difficultyKey === 'normal';
    this.timerEnabled = true;
    this.emit('settings');
  }

  createPuzzle(seed = null) {
    if (!this.image) throw new Error('Upload an image before creating the puzzle.');
    const difficulty = this.difficulty;
    this.puzzle = PuzzleGenerator.create({
      image: this.image,
      imageDataUrl: this.imageDataUrl,
      targetPieces: this.targetPieces,
      difficulty,
      fitMode: this.fitMode,
      imageRotation: this.imageRotation,
      options: { seed }
    });
    this.actualPieces = this.puzzle.pieceCount;
    this.moves = 0;
    this.elapsedBeforeStart = 0;
    this.startedAt = performance.now();
    this.paused = false;
    this.completed = false;
    this.selectedGroup = null;
    this.lastZ = this.puzzle.pieceCount + 1;
    this.revealUntil = 0;
    this.emit('created', { puzzle: this.puzzle });
  }

  restartPuzzle() {
    if (!this.puzzle) return;
    this.createPuzzle(this.puzzle.seed);
  }

  getElapsedSeconds() {
    if (!this.timerEnabled) return 0;
    if (!this.startedAt) return 0;
    if (this.paused || this.completed) return this.elapsedBeforeStart;
    return this.elapsedBeforeStart + (performance.now() - this.startedAt) / 1000;
  }

  pause() {
    if (this.paused || !this.puzzle) return;
    this.elapsedBeforeStart = this.getElapsedSeconds();
    this.paused = true;
    this.emit('pause');
  }

  resume() {
    if (!this.paused || !this.puzzle) return;
    this.startedAt = performance.now();
    this.paused = false;
    this.emit('resume');
  }

  getGroupPieces(groupId) {
    if (!this.puzzle) return [];
    return this.puzzle.pieces.filter(piece => piece.groupId === groupId);
  }

  bringGroupToFront(groupId) {
    const group = this.getGroupPieces(groupId);
    for (const piece of group) piece.z = ++this.lastZ;
  }

  rotateGroup(groupId) {
    if (!this.difficulty.rotationEnabled || !this.puzzle) return false;
    const group = this.getGroupPieces(groupId);
    if (!group.length) return false;
    for (const piece of group) {
      piece.rot = (piece.rot + 90) % 360;
      piece.z = ++this.lastZ;
    }
    this.moves++;
    this.emit('move');
    return true;
  }

  moveGroup(groupId, dx, dy) {
    const group = this.getGroupPieces(groupId);
    for (const piece of group) {
      piece.x += dx;
      piece.y += dy;
    }
  }

  setGroupPositionFromOffsets(groupId, worldX, worldY, offsets) {
    const group = this.getGroupPieces(groupId);
    for (const piece of group) {
      const off = offsets.get(piece.id);
      if (!off) continue;
      piece.x = worldX + off.x;
      piece.y = worldY + off.y;
    }
  }

  dropGroup(groupId, wasMoved = true) {
    if (!this.puzzle || groupId == null) return;
    if (wasMoved) this.moves++;
    const group = this.getGroupPieces(groupId);
    this.trySnapGroup(group);
    this.mergeAlignedNeighbors();
    this.updateCompletion();
    this.emit('move');
  }

  trySnapGroup(group) {
    if (!group.length) return false;
    const snapDistance = this.difficulty.snapDistance;
    let anchor = null;
    for (const piece of group) {
      if (piece.rot % 360 !== 0) continue;
      if (distance(piece.x, piece.y, piece.correctX, piece.correctY) <= snapDistance) {
        anchor = piece;
        break;
      }
    }
    if (!anchor) return false;
    const dx = anchor.correctX - anchor.x;
    const dy = anchor.correctY - anchor.y;
    for (const piece of group) {
      piece.x += dx;
      piece.y += dy;
      piece.pulseUntil = performance.now() + 420;
    }
    this.emit('snap');
    return true;
  }

  mergeGroups(a, b) {
    if (a === b) return;
    const keep = Math.min(a, b);
    const remove = Math.max(a, b);
    for (const piece of this.puzzle.pieces) {
      if (piece.groupId === remove) piece.groupId = keep;
    }
  }

  mergeAlignedNeighbors() {
    const p = this.puzzle;
    const threshold = this.difficulty.snapDistance + 3;
    const byKey = new Map(p.pieces.map(piece => [`${piece.row},${piece.col}`, piece]));
    let merged = 0;
    for (const piece of p.pieces) {
      const candidates = [byKey.get(`${piece.row},${piece.col + 1}`), byKey.get(`${piece.row + 1},${piece.col}`)].filter(Boolean);
      for (const other of candidates) {
        if (piece.groupId === other.groupId) continue;
        if (piece.rot % 360 !== 0 || other.rot % 360 !== 0) continue;
        const expectedDx = other.correctX - piece.correctX;
        const expectedDy = other.correctY - piece.correctY;
        const actualDx = other.x - piece.x;
        const actualDy = other.y - piece.y;
        if (Math.hypot(expectedDx - actualDx, expectedDy - actualDy) <= threshold) {
          const fixDx = (piece.correctX - piece.x + other.correctX - other.x) / 2;
          const fixDy = (piece.correctY - piece.y + other.correctY - other.y) / 2;
          this.mergeGroups(piece.groupId, other.groupId);
          const group = this.getGroupPieces(piece.groupId);
          for (const gp of group) {
            gp.x += fixDx;
            gp.y += fixDy;
            gp.pulseUntil = performance.now() + 420;
          }
          merged++;
        }
      }
    }
    if (merged) this.emit('snap');
  }

  getProgress() {
    if (!this.puzzle) return { percent: 0, connected: 0, solved: 0, groups: 0 };
    let solved = 0;
    const groups = new Set();
    for (const piece of this.puzzle.pieces) {
      groups.add(piece.groupId);
      if (piece.rot % 360 === 0 && distance(piece.x, piece.y, piece.correctX, piece.correctY) < 2.5) solved++;
    }
    return {
      percent: Math.round((solved / this.puzzle.pieceCount) * 100),
      connected: this.puzzle.pieceCount - groups.size,
      solved,
      groups: groups.size
    };
  }

  updateCompletion() {
    const progress = this.getProgress();
    if (!this.completed && progress.solved === this.puzzle.pieceCount) {
      this.completed = true;
      this.elapsedBeforeStart = this.getElapsedSeconds();
      this.emit('complete');
    }
  }

  shufflePieces() {
    if (!this.puzzle) return;
    const { boardW, boardH, pieces } = this.puzzle;
    const scatter = this.difficulty.scatter;
    for (const piece of pieces) {
      piece.x = Math.random() * (boardW + scatter) - scatter * 0.5;
      piece.y = Math.random() * (boardH + scatter) - scatter * 0.5;
      if (this.difficulty.rotationEnabled) piece.rot = Math.floor(Math.random() * 4) * 90;
      piece.groupId = piece.id;
      piece.z = ++this.lastZ;
    }
    this.moves++;
    this.completed = false;
    this.emit('move');
  }

  sortEdges() {
    if (!this.puzzle) return;
    const edgePieces = this.puzzle.pieces.filter(piece => piece.isEdge);
    const perRow = Math.max(1, Math.ceil(Math.sqrt(edgePieces.length)));
    edgePieces.forEach((piece, i) => {
      piece.x = -260 + (i % perRow) * (piece.w + 12);
      piece.y = -180 + Math.floor(i / perRow) * (piece.h + 12);
      piece.z = ++this.lastZ;
    });
    this.moves++;
    this.emit('move');
  }

  hint() {
    if (!this.puzzle) return null;
    const unsolved = this.puzzle.pieces.filter(piece => distance(piece.x, piece.y, piece.correctX, piece.correctY) > 4 || piece.rot % 360 !== 0);
    const piece = unsolved[Math.floor(Math.random() * unsolved.length)] || this.puzzle.pieces[0];
    if (!piece) return null;
    piece.pulseUntil = performance.now() + 2600;
    piece.z = ++this.lastZ;
    this.emit('hint', { piece });
    return piece;
  }

  reveal(seconds = 3) {
    this.revealUntil = performance.now() + seconds * 1000;
    this.emit('reveal');
  }

  serialize() {
    if (!this.puzzle) throw new Error('There is no active puzzle to save.');
    return {
      version: 1,
      imageDataUrl: this.imageDataUrl,
      fitMode: this.fitMode,
      imageRotation: this.imageRotation,
      targetPieces: this.targetPieces,
      actualPieces: this.actualPieces,
      difficultyKey: this.difficultyKey,
      rotationOverride: this.rotationOverride,
      ghostEnabled: this.ghostEnabled,
      timerEnabled: this.timerEnabled,
      seed: this.puzzle.seed,
      moves: this.moves,
      elapsed: this.getElapsedSeconds(),
      pieces: this.puzzle.pieces.map(piece => ({ id: piece.id, x: piece.x, y: piece.y, rot: piece.rot, groupId: piece.groupId, z: piece.z }))
    };
  }

  async hydrateFromSave(data, loadImage) {
    const image = await loadImage(data.imageDataUrl);
    this.image = image;
    this.imageDataUrl = data.imageDataUrl;
    this.fitMode = data.fitMode || 'fit';
    this.imageRotation = data.imageRotation || 0;
    this.targetPieces = data.targetPieces || 12;
    this.difficultyKey = data.difficultyKey || 'easy';
    this.rotationOverride = Boolean(data.rotationOverride);
    this.ghostEnabled = data.ghostEnabled !== false;
    this.timerEnabled = data.timerEnabled !== false;
    this.createPuzzle(data.seed);
    const savedById = new Map((data.pieces || []).map(piece => [piece.id, piece]));
    for (const piece of this.puzzle.pieces) {
      const saved = savedById.get(piece.id);
      if (!saved) continue;
      piece.x = saved.x;
      piece.y = saved.y;
      piece.rot = saved.rot;
      piece.groupId = saved.groupId;
      piece.z = saved.z;
    }
    this.moves = data.moves || 0;
    this.elapsedBeforeStart = data.elapsed || 0;
    this.startedAt = performance.now();
    this.paused = false;
    this.completed = false;
    this.lastZ = Math.max(...this.puzzle.pieces.map(piece => piece.z), 1000);
    this.updateCompletion();
    this.emit('loaded');
  }

  timerLabel() {
    return this.timerEnabled ? formatTime(this.getElapsedSeconds()) : 'Hidden';
  }
}
