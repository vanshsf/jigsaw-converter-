export class InputManager {
  constructor(canvas, state, renderer, ui) {
    this.canvas = canvas;
    this.state = state;
    this.renderer = renderer;
    this.ui = ui;
    this.dragging = false;
    this.panning = false;
    this.activePointerId = null;
    this.pointerMap = new Map();
    this.lastClient = { x: 0, y: 0 };
    this.lastTap = 0;
    this.lastTapPiece = null;
    this.dragOffsets = new Map();
    this.dragMoved = false;
    this.pinch = null;
    this.bind();
  }

  bind() {
    this.canvas.addEventListener('pointerdown', event => this.onPointerDown(event));
    this.canvas.addEventListener('pointermove', event => this.onPointerMove(event));
    this.canvas.addEventListener('pointerup', event => this.onPointerUp(event));
    this.canvas.addEventListener('pointercancel', event => this.onPointerUp(event));
    this.canvas.addEventListener('wheel', event => this.onWheel(event), { passive: false });
    this.canvas.addEventListener('contextmenu', event => event.preventDefault());
    window.addEventListener('keydown', event => this.onKey(event));
  }

  onPointerDown(event) {
    if (!this.state.puzzle || this.state.paused) return;
    this.canvas.setPointerCapture?.(event.pointerId);
    this.pointerMap.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (this.pointerMap.size === 2) {
      const pts = [...this.pointerMap.values()];
      this.pinch = {
        distance: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y),
        scale: this.renderer.view.scale,
        center: { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 }
      };
      this.dragging = false;
      this.panning = true;
      return;
    }

    const world = this.renderer.screenToWorld(event.clientX, event.clientY);
    const hit = this.renderer.hitTest(world.x, world.y);

    if (event.button === 2) {
      if (hit) {
        this.state.rotateGroup(hit.groupId);
        this.renderer.requestRender();
      }
      return;
    }

    const now = performance.now();
    if (hit && now - this.lastTap < 280 && this.lastTapPiece === hit.id) {
      this.state.rotateGroup(hit.groupId);
      this.lastTap = 0;
      this.renderer.requestRender();
      return;
    }
    this.lastTap = now;
    this.lastTapPiece = hit?.id ?? null;

    this.activePointerId = event.pointerId;
    this.lastClient = { x: event.clientX, y: event.clientY };
    this.dragMoved = false;

    if (hit) {
      this.dragging = true;
      this.panning = false;
      this.state.selectedGroup = hit.groupId;
      this.renderer.activeGroup = hit.groupId;
      this.state.bringGroupToFront(hit.groupId);
      this.dragOffsets.clear();
      for (const piece of this.state.getGroupPieces(hit.groupId)) {
        this.dragOffsets.set(piece.id, { x: piece.x - world.x, y: piece.y - world.y });
      }
      this.renderer.requestRender();
    } else {
      this.dragging = false;
      this.panning = true;
      this.renderer.activeGroup = null;
      this.state.selectedGroup = null;
      this.renderer.requestRender();
    }
  }

  onPointerMove(event) {
    if (!this.state.puzzle || this.state.paused) return;
    if (this.pointerMap.has(event.pointerId)) this.pointerMap.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (this.pointerMap.size >= 2 && this.pinch) {
      const pts = [...this.pointerMap.values()].slice(0, 2);
      const newDistance = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const center = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
      const factor = newDistance / Math.max(1, this.pinch.distance);
      this.renderer.view.scale = this.pinch.scale;
      this.renderer.zoom(factor, center.x - this.canvas.getBoundingClientRect().left, center.y - this.canvas.getBoundingClientRect().top);
      const dx = center.x - this.pinch.center.x;
      const dy = center.y - this.pinch.center.y;
      this.renderer.pan(dx, dy);
      this.pinch.center = center;
      this.pinch.scale = this.renderer.view.scale;
      this.pinch.distance = newDistance;
      return;
    }

    if (this.activePointerId !== event.pointerId) return;
    const dx = event.clientX - this.lastClient.x;
    const dy = event.clientY - this.lastClient.y;
    if (Math.hypot(dx, dy) > 0.5) this.dragMoved = true;

    if (this.dragging && this.state.selectedGroup != null) {
      const world = this.renderer.screenToWorld(event.clientX, event.clientY);
      this.state.setGroupPositionFromOffsets(this.state.selectedGroup, world.x, world.y, this.dragOffsets);
      this.renderer.requestRender();
    } else if (this.panning) {
      this.renderer.pan(dx, dy);
    }
    this.lastClient = { x: event.clientX, y: event.clientY };
  }

  onPointerUp(event) {
    this.pointerMap.delete(event.pointerId);
    if (this.pointerMap.size < 2) this.pinch = null;

    if (this.activePointerId === event.pointerId) {
      if (this.dragging && this.state.selectedGroup != null) {
        this.state.dropGroup(this.state.selectedGroup, this.dragMoved);
      }
      this.dragging = false;
      this.panning = false;
      this.activePointerId = null;
      this.renderer.activeGroup = null;
      this.state.selectedGroup = null;
      this.renderer.requestRender();
    }
  }

  onWheel(event) {
    if (!this.state.puzzle || this.state.paused) return;
    event.preventDefault();
    const rect = this.canvas.getBoundingClientRect();
    const factor = event.deltaY < 0 ? 1.12 : 0.88;
    this.renderer.zoom(factor, event.clientX - rect.left, event.clientY - rect.top);
  }

  onKey(event) {
    if (!this.state.puzzle) return;
    const key = event.key.toLowerCase();
    if (key === 'r' && this.state.selectedGroup != null) {
      this.state.rotateGroup(this.state.selectedGroup);
      this.renderer.requestRender();
    } else if (key === ' ') {
      event.preventDefault();
      this.state.ghostEnabled = !this.state.ghostEnabled;
      this.ui?.toast?.(`Ghost image ${this.state.ghostEnabled ? 'enabled' : 'disabled'}.`, 'good');
      this.renderer.requestRender();
    } else if (key === 'h') {
      this.ui?.runHint?.();
    } else if (key === 'f') {
      this.ui?.toggleFullscreen?.();
    } else if (key === 'escape') {
      this.ui?.openPause?.();
    }
  }
}
