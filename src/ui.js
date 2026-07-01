import { compressImageDataUrl, describeBytes, fileToDataUrl, fetchUrlAsDataUrl, formatTime, loadImage } from './utils.js';
import { DIFFICULTIES } from './gameState.js';
import { StorageManager } from './storage.js';
import { SoundManager } from './soundManager.js';

export class UIController {
  constructor(state, renderer) {
    this.state = state;
    this.renderer = renderer;
    this.$ = selector => document.querySelector(selector);
    this.$$ = selector => [...document.querySelectorAll(selector)];
    this.timerId = null;
    this.sound = new SoundManager();
    this.bindStaticControls();
    this.initIntro();
    this.bindStateEvents();
    this.updateDifficultyCopy();
    this.updatePieceLabel();
    this.startStatsLoop();
  }

  initIntro() {
    const overlay = this.$('#introOverlay');
    const skip = this.$('#skipIntroBtn');
    if (!overlay) return;
    const close = () => overlay.classList.add('intro-hidden');
    skip?.addEventListener('click', () => {
      this.sound.play('click');
      close();
    });
    setTimeout(close, 2600);
  }

  bindSoundButtons() {
    const update = () => {
      const label = this.sound.enabled ? 'Sound On' : 'Sound Off';
      this.$$('#soundToggleMain, #soundTogglePanel').forEach(btn => {
        btn.textContent = label;
        btn.classList.toggle('sound-off', !this.sound.enabled);
      });
    };
    this.$$('#soundToggleMain, #soundTogglePanel').forEach(btn => {
      btn.addEventListener('click', () => {
        this.sound.toggle();
        update();
        if (this.sound.enabled) this.sound.play('success');
      });
    });
    update();
  }

  bindGlobalButtonSounds() {
    document.addEventListener('pointerdown', event => {
      const button = event.target.closest?.('button, .preset, select');
      if (!button) return;
      this.sound.unlock();
      if (!button.matches('#soundToggleMain, #soundTogglePanel, #skipIntroBtn')) this.sound.play('click');
    }, { capture: true });
  }

  showBuildOverlay(show) {
    this.$('#buildOverlay')?.classList.toggle('hidden', !show);
  }

  bindStaticControls() {
    this.bindSoundButtons();
    this.bindGlobalButtonSounds();
    this.$('#startBtn').addEventListener('click', () => this.showScreen('uploadScreen'));
    this.$('#heroStartBtn').addEventListener('click', () => this.showScreen('uploadScreen'));
    this.$$('#app [data-screen]').forEach(btn => btn.addEventListener('click', () => this.showScreen(btn.dataset.screen)));

    this.$('#chooseImageBtn').addEventListener('click', () => this.$('#fileInput').click());
    this.$('#fileInput').addEventListener('change', event => this.handleFile(event.target.files?.[0]));

    const uploadZone = this.$('#uploadZone');
    uploadZone.addEventListener('click', event => {
      if (event.target.id !== 'chooseImageBtn') this.$('#fileInput').click();
    });
    uploadZone.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') this.$('#fileInput').click();
    });
    ['dragenter', 'dragover'].forEach(name => uploadZone.addEventListener(name, event => {
      event.preventDefault();
      uploadZone.classList.add('dragover');
    }));
    ['dragleave', 'drop'].forEach(name => uploadZone.addEventListener(name, event => {
      event.preventDefault();
      uploadZone.classList.remove('dragover');
    }));
    uploadZone.addEventListener('drop', event => this.handleFile(event.dataTransfer.files?.[0]));

    this.$$('.fit-controls [data-fit]').forEach(btn => {
      btn.addEventListener('click', () => {
        this.state.fitMode = btn.dataset.fit;
        this.$$('.fit-controls [data-fit]').forEach(b => b.classList.toggle('active', b === btn));
        this.updatePreviewTransform();
      });
    });
    this.$('#rotateImageBtn').addEventListener('click', () => {
      this.state.imageRotation = (this.state.imageRotation + 90) % 360;
      this.updatePreviewTransform();
    });
    this.$('#resetImageBtn').addEventListener('click', () => {
      this.state.fitMode = 'fit';
      this.state.imageRotation = 0;
      this.$$('.fit-controls [data-fit]').forEach(b => b.classList.toggle('active', b.dataset.fit === 'fit'));
      this.updatePreviewTransform();
    });
    this.$('#continueSetupBtn').addEventListener('click', () => this.showScreen('setupScreen'));

    this.$$('.sample-card, .mini-sample-card').forEach(btn => btn.addEventListener('click', () => {
      this.loadSample(btn.dataset.sample, btn.dataset.title || 'Sample World');
    }));

    this.$$('.preset').forEach(btn => btn.addEventListener('click', () => {
      const value = Number(btn.dataset.pieces);
      this.state.setTargetPieces(value);
      this.$('#pieceSlider').value = String(value);
      this.$$('.preset').forEach(b => b.classList.toggle('active', b === btn));
      this.updatePieceLabel();
    }));

    this.$('#pieceSlider').addEventListener('input', event => {
      this.state.setTargetPieces(event.target.value);
      this.$$('.preset').forEach(b => b.classList.toggle('active', Number(b.dataset.pieces) === Number(event.target.value)));
      this.updatePieceLabel();
    });

    this.$('#difficultySelect').addEventListener('change', event => {
      this.state.setDifficulty(event.target.value);
      this.updateDifficultyCopy();
      this.syncTogglesFromState();
    });
    this.$('#rotationToggle').addEventListener('change', event => { this.state.rotationOverride = event.target.checked; });
    this.$('#ghostToggle').addEventListener('change', event => { this.state.ghostEnabled = event.target.checked; this.renderer.requestRender(); });
    this.$('#timerToggle').addEventListener('change', event => { this.state.timerEnabled = event.target.checked; this.updateStats(); });
    this.$('#createPuzzleBtn').addEventListener('click', () => this.createPuzzle());

    this.$('#pauseBtn').addEventListener('click', () => this.openPause());
    this.$('#resumeBtn').addEventListener('click', () => this.closePause());
    this.$('#restartBtn').addEventListener('click', () => {
      this.closePause();
      this.state.restartPuzzle();
      this.renderer.resetView();
      this.toast('Puzzle restarted.', 'good');
    });
    this.$('#exitBtn').addEventListener('click', () => {
      this.closePause();
      this.showScreen('homeScreen');
    });

    this.$('#zoomInBtn').addEventListener('click', () => this.renderer.zoom(1.18));
    this.$('#zoomOutBtn').addEventListener('click', () => this.renderer.zoom(0.84));
    this.$('#resetViewBtn').addEventListener('click', () => this.renderer.resetView());
    this.$('#fullscreenBtn').addEventListener('click', () => this.toggleFullscreen());
    this.$('#hintBtn').addEventListener('click', () => this.runHint());
    this.$('#ghostBtn').addEventListener('click', () => {
      this.state.ghostEnabled = !this.state.ghostEnabled;
      this.$('#ghostToggle').checked = this.state.ghostEnabled;
      this.renderer.requestRender();
      this.toast(`Ghost image ${this.state.ghostEnabled ? 'enabled' : 'disabled'}.`, 'good');
    });
    this.$('#revealBtn').addEventListener('click', () => {
      this.state.reveal(3);
      this.sound.play('reveal');
      this.toast('Reference revealed for 3 seconds.', 'good');
    });
    this.$('#edgeBtn').addEventListener('click', () => this.sortEdges());
    this.$('#shuffleBtn').addEventListener('click', () => {
      this.state.shufflePieces();
      this.sound.play('shuffle');
      this.toast('Pieces shuffled.', 'good');
    });
    this.$('#saveBtn').addEventListener('click', () => this.saveGame());
    this.$('#loadBtn').addEventListener('click', () => this.loadGame());
    this.$('#loadSavedHome').addEventListener('click', () => this.loadGame());
    this.$('#deleteSaveBtn').addEventListener('click', () => {
      StorageManager.delete();
      this.toast('Saved game deleted.', 'good');
    });
    this.$('#backMenuBtn').addEventListener('click', () => this.showScreen('homeScreen'));
    this.$('#playAgainBtn').addEventListener('click', () => {
      this.closeComplete();
      this.state.restartPuzzle();
      this.showScreen('gameScreen');
      this.renderer.resetView();
    });
    this.$('#newImageBtn').addEventListener('click', () => {
      this.closeComplete();
      this.showScreen('uploadScreen');
    });
  }

  bindStateEvents() {
    ['created', 'loaded', 'move', 'hint', 'reveal'].forEach(name => {
      this.state.addEventListener(name, () => {
        this.renderer.requestRender();
        this.updateStats();
      });
    });
    this.state.addEventListener('snap', () => {
      this.sound.play('snap');
      this.renderer.requestRender();
      this.updateStats();
    });
    this.state.addEventListener('complete', () => {
      this.sound.play('complete');
      this.updateStats();
      this.openComplete();
    });
  }

  showScreen(screenId) {
    this.$$('.screen').forEach(screen => screen.classList.toggle('active', screen.id === screenId));
    if (screenId === 'gameScreen') {
      setTimeout(() => {
        this.renderer.resize();
        this.renderer.resetView();
      }, 60);
    }
  }

  async loadSample(path, title) {
    try {
      this.showScreen('uploadScreen');
      this.toast(`Loading ${title}...`, 'good');
      const dataUrl = await fetchUrlAsDataUrl(path);
      const img = await loadImage(dataUrl);
      this.state.setImage(img, dataUrl, {
        name: title,
        size: dataUrl.length,
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        source: 'built-in'
      });
      this.applyLoadedImageToUI(dataUrl, title, img.naturalWidth || img.width, img.naturalHeight || img.height, dataUrl.length);
      this.sound.play('success');
      this.toast(`${title} is ready. Continue to setup.`, 'good');
    } catch (error) {
      console.error(error);
      this.toast(error.message || 'Sample image loading failed.', 'bad');
    }
  }

  async handleFile(file) {
    if (!file) return;
    const validTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!validTypes.includes(file.type)) {
      this.toast('Unsupported image. Use JPG, PNG, or WEBP.', 'bad');
      return;
    }
    if (file.size > 24 * 1024 * 1024) {
      this.toast('This file is very large. It will be optimized locally before play.', 'warn');
    }

    try {
      this.toast('Loading image locally...', 'good');
      const rawDataUrl = await fileToDataUrl(file);
      const img = await loadImage(rawDataUrl);
      const compressed = compressImageDataUrl(img, 1800, 0.88);
      const compressedImg = await loadImage(compressed);
      this.state.setImage(compressedImg, compressed, {
        name: file.name,
        size: file.size,
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height
      });
      this.applyLoadedImageToUI(compressed, file.name, img.naturalWidth || img.width, img.naturalHeight || img.height, file.size);
      this.sound.play('success');
      this.toast('Image ready. Choose puzzle settings.', 'good');
    } catch (error) {
      console.error(error);
      this.toast(error.message || 'Image loading failed.', 'bad');
    }
  }

  applyLoadedImageToUI(src, name, width, height, size) {
    this.$('#imagePreview').src = src;
    this.$('#imagePreview').style.display = 'block';
    this.$('#noPreview').style.display = 'none';
    this.$('#continueSetupBtn').disabled = false;
    this.$('#imageMeta').textContent = `${name} • ${width}×${height} • ${describeBytes(size)}`;
    this.$('#previewImgPanel').src = src;
    this.$('#previewImgPanel').style.display = 'block';
    this.updatePreviewTransform();
  }

  updatePreviewTransform() {
    const preview = this.$('#imagePreview');
    preview.style.objectFit = this.state.fitMode === 'fit' ? 'contain' : 'cover';
    preview.style.transform = `rotate(${this.state.imageRotation}deg)`;
  }

  updatePieceLabel() {
    const count = this.state.targetPieces;
    this.$('#pieceCountLabel').textContent = `${count} piece target`;
    this.$('#performanceNotice').classList.toggle('hidden', count < 500);
  }

  updateDifficultyCopy() {
    const diff = DIFFICULTIES[this.$('#difficultySelect').value] || DIFFICULTIES.easy;
    this.$('#difficultyCopy').textContent = diff.copy;
  }

  syncTogglesFromState() {
    this.$('#rotationToggle').checked = this.state.rotationOverride;
    this.$('#ghostToggle').checked = this.state.ghostEnabled;
    this.$('#timerToggle').checked = this.state.timerEnabled;
  }

  async createPuzzle() {
    if (!this.state.image) {
      this.toast('Upload an image or choose a built-in sample first.', 'bad');
      this.showScreen('uploadScreen');
      return;
    }
    this.state.rotationOverride = this.$('#rotationToggle').checked;
    this.state.ghostEnabled = this.$('#ghostToggle').checked;
    this.state.timerEnabled = this.$('#timerToggle').checked;
    this.$('#createPuzzleBtn').disabled = true;
    this.$('#createPuzzleBtn').textContent = 'Building puzzle...';
    this.showBuildOverlay(true);
    this.sound.play('build');
    await new Promise(resolve => requestAnimationFrame(resolve));
    try {
      this.state.createPuzzle();
      this.$('#previewImgPanel').src = this.state.puzzle.sourceDataUrl;
      this.$('#previewImgPanel').style.display = 'block';
      this.showScreen('gameScreen');
      this.updateStats();
      this.sound.play('success');
      this.toast(`Created ${this.state.puzzle.pieceCount} real jigsaw pieces.`, 'good');
    } catch (error) {
      console.error(error);
      this.toast(error.message || 'Puzzle creation failed.', 'bad');
    } finally {
      this.showBuildOverlay(false);
      this.$('#createPuzzleBtn').disabled = false;
      this.$('#createPuzzleBtn').textContent = 'Create Puzzle';
    }
  }

  startStatsLoop() {
    clearInterval(this.timerId);
    this.timerId = setInterval(() => this.updateStats(), 500);
  }

  updateStats() {
    const progress = this.state.getProgress();
    const puzzle = this.state.puzzle;
    this.$('#timerStat').textContent = this.state.timerLabel();
    this.$('#movesStat').textContent = String(this.state.moves);
    this.$('#connectedStat').textContent = String(progress.connected);
    this.$('#progressStat').textContent = `${progress.percent}%`;
    this.$('#progressMini').textContent = `${progress.percent}%`;
    this.$('#progressFill').style.width = `${progress.percent}%`;
    this.$('#difficultyStat').textContent = DIFFICULTIES[this.state.difficultyKey]?.label || 'Easy';
    this.$('#pieceCountStat').textContent = puzzle ? String(puzzle.pieceCount) : String(this.state.targetPieces);
  }

  openPause() {
    if (!this.state.puzzle) return;
    this.state.pause();
    if (!this.$('#pauseModal').open) this.$('#pauseModal').showModal();
  }

  closePause() {
    if (this.$('#pauseModal').open) this.$('#pauseModal').close();
    this.state.resume();
  }

  openComplete() {
    const puzzle = this.state.puzzle;
    this.$('#completedImg').src = puzzle.sourceDataUrl;
    this.$('#completeTime').textContent = formatTime(this.state.getElapsedSeconds());
    this.$('#completeMoves').textContent = String(this.state.moves);
    this.$('#completePieces').textContent = String(puzzle.pieceCount);
    const efficiency = Math.max(40, Math.round(100 - (this.state.moves / Math.max(1, puzzle.pieceCount * 4)) * 30));
    this.$('#completeScore').textContent = `${efficiency}%`;
    if (!this.$('#completeModal').open) this.$('#completeModal').showModal();
  }

  closeComplete() {
    if (this.$('#completeModal').open) this.$('#completeModal').close();
  }

  runHint() {
    const diff = this.state.difficulty;
    if (!diff.hints && this.state.difficultyKey !== 'hard') {
      this.toast('Hints are disabled for this difficulty. Use Reveal 3s if you want quick guidance.', 'warn');
      return;
    }
    const piece = this.state.hint();
    if (piece) this.toast(`Hint: highlighted piece ${piece.id + 1}.`, 'good');
  }

  sortEdges() {
    if (!this.state.difficulty.edgeSort) {
      this.toast('Edge sorting is locked on this difficulty.', 'warn');
      return;
    }
    this.state.sortEdges();
    this.toast('Edge pieces sorted near the board.', 'good');
  }

  saveGame() {
    try {
      const result = StorageManager.save(this.state.serialize());
      if (result.ok) { this.sound.play('success'); this.toast('Game saved locally in this browser.', 'good'); }
      else this.toast(result.message, 'bad');
    } catch (error) {
      this.toast(error.message || 'Save failed.', 'bad');
    }
  }

  async loadGame() {
    const data = StorageManager.load();
    if (!data) {
      this.toast('No saved game found in this browser.', 'warn');
      return;
    }
    try {
      this.toast('Loading saved puzzle...', 'good');
      await this.state.hydrateFromSave(data, loadImage);
      this.applyLoadedImageToUI(this.state.imageDataUrl, 'Saved Puzzle', this.state.image.naturalWidth || this.state.image.width, this.state.image.naturalHeight || this.state.image.height, this.state.imageDataUrl.length);
      this.$('#pieceSlider').value = String(this.state.targetPieces);
      this.$('#difficultySelect').value = this.state.difficultyKey;
      this.updateDifficultyCopy();
      this.syncTogglesFromState();
      this.showScreen('gameScreen');
      this.renderer.resetView();
      this.sound.play('success');
      this.toast('Saved game loaded.', 'good');
    } catch (error) {
      console.error(error);
      this.toast(error.message || 'Saved game could not be loaded.', 'bad');
    }
  }

  toggleFullscreen() {
    const target = document.documentElement;
    if (!document.fullscreenElement) target.requestFullscreen?.();
    else document.exitFullscreen?.();
  }

  toast(message, tone = '') {
    if (tone === 'bad') this.sound.play('error');
    const container = this.$('#toastContainer');
    const node = document.createElement('div');
    node.className = `toast ${tone}`.trim();
    node.textContent = message;
    container.appendChild(node);
    setTimeout(() => {
      node.style.opacity = '0';
      node.style.transform = 'translateY(10px)';
      node.style.transition = 'opacity .22s ease, transform .22s ease';
      setTimeout(() => node.remove(), 240);
    }, 3100);
  }
}
