import test from 'node:test';
import assert from 'node:assert/strict';
import { overview } from '../src/seatingView.js';
import { ZONES } from '../src/seatingData.js';

test('table targets stay inside the overview and clear both control rows while rotating', () => {
  for (const plan of Object.values(ZONES)) {
    for (let degrees = 0; degrees < 360; degrees += 5) {
      const a = degrees * Math.PI / 180;
      for (const p of [.66, .78, 1, 1.38]) {
        const scale = overview(plan, a, p, 392, 460, 68);
        for (const tb of plan.tables) {
          const x = tb.x + 14 + tb.w / 2 - 196, z = tb.y + 14 + tb.h / 2 - 230;
          const left = 196 + scale * (Math.cos(a) * x - Math.sin(a) * z);
          const top = 230 + scale * (Math.sin(p) * (Math.sin(a) * x + Math.cos(a) * z) - (tb.bar ? 7 : -3) * Math.cos(p));
          assert.ok(left >= 26 && left <= 359 && top >= 97 && top <= 366, 'Table ' + tb.id);
        }
      }
    }
  }
});
