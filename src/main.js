import { GameState } from './gameState.js';
import { Renderer } from './renderer.js';
import { InputManager } from './inputManager.js';
import { UIController } from './ui.js';

const state = new GameState();
const canvas = document.querySelector('#gameCanvas');
const renderer = new Renderer(canvas, state);
const ui = new UIController(state, renderer);
new InputManager(canvas, state, renderer, ui);

state.addEventListener('created', () => renderer.resetView());
state.addEventListener('loaded', () => renderer.resetView());
state.addEventListener('move', () => renderer.requestRender());
state.addEventListener('snap', () => renderer.requestRender());
state.addEventListener('reveal', () => renderer.requestRender());

window.PixelJigsawPro = { state, renderer, ui };
