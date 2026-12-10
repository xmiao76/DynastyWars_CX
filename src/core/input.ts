export interface Input {
  x: number;
  y: number;
  j: boolean;
  k: boolean;
}

export const NEUTRAL: Input = { x: 0, y: 0, j: false, k: false };
export const TICK_MS = 1000 / 60;

export class ActionBuffer {
  private attack = -1;
  private jump = -1;
  private readonly chordWindow = 4;

  push(j: boolean, k: boolean, tick: number) {
    if (j && this.attack < 0) this.attack = tick;
    if (k && this.jump < 0) this.jump = tick;
  }

  read(tick: number, x: number, y: number): Input {
    if (this.attack >= 0 && this.jump >= 0 && Math.abs(this.attack - this.jump) <= this.chordWindow) {
      this.clear();
      return { x, y, j: true, k: true };
    }
    const j = this.attack >= 0 && tick - this.attack >= this.chordWindow;
    const k = this.jump >= 0 && tick - this.jump >= this.chordWindow;
    if (j) this.attack = -1;
    if (k) this.jump = -1;
    return { x, y, j, k };
  }

  clear() {
    this.attack = this.jump = -1;
  }
}

export class FixedClock {
  private remainder = 0;

  advance(milliseconds: number, step: () => void) {
    this.remainder += Math.min(milliseconds, 250);
    while (this.remainder + 1e-8 >= TICK_MS) {
      this.remainder -= TICK_MS;
      step();
    }
  }

  clear() {
    this.remainder = 0;
  }
}
