// Haptics: short vibration patterns on Android (iOS browsers do not support vibration).
const PATTERNS = {
  tap: 8,
  strike: 22,
  hurt: [70, 50, 140],
  kill: [25, 35, 25, 35, 90],
  jester: [15, 30, 15, 30, 15, 30, 45],
};

export class Haptics {
  enabled = true;

  get supported() { return typeof navigator.vibrate === 'function'; }

  buzz(name) {
    if (!this.enabled || !this.supported) return;
    try { navigator.vibrate(PATTERNS[name]); } catch { /* blocked by the browser */ }
  }
}
