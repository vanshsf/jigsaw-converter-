import { safeJsonParse } from './utils.js';

const SAVE_KEY = 'pixeljigsaw-pro-save-v1';

export class StorageManager {
  static save(data) {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
      return { ok: true };
    } catch (error) {
      return {
        ok: false,
        message: 'Save failed. The image may be too large for localStorage. Try a smaller image or continue without saving.',
        error
      };
    }
  }

  static load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      return safeJsonParse(raw, null);
    } catch {
      return null;
    }
  }

  static delete() {
    localStorage.removeItem(SAVE_KEY);
  }

  static hasSave() {
    return Boolean(localStorage.getItem(SAVE_KEY));
  }
}
