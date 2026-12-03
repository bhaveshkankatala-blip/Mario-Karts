export interface DriveInput {
  throttle: number; // 0..1
  brake: number; // 0..1
  steer: number; // -1 (left) .. +1 (right)
  driftHeld: boolean;
  hopJustPressed: boolean;
  fireJustPressed: boolean;
  fireBackward: boolean;
  respawnJustPressed: boolean;
  spectatePrevPressed: boolean;
  spectateNextPressed: boolean;
  spectateOrbitToggle: boolean;
}

export class InputManager {
  private keys = new Set<string>();
  private prevDrift = false;
  private prevFire = false;
  private prevRespawn = false;
  private prevSpecPrev = false;
  private prevSpecNext = false;
  private prevOrbit = false;
  private enabled = true;

  private onKeyDown = (e: KeyboardEvent) => {
    if (document.activeElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) {
      return;
    }
    this.keys.add(e.code);
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
      e.preventDefault();
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private onBlur = () => {
    this.keys.clear();
  };

  public attach() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
  }

  public detach() {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    this.keys.clear();
  }

  public setEnabled(en: boolean) {
    this.enabled = en;
    if (!en) this.keys.clear();
  }

  public poll(): DriveInput {
    if (!this.enabled) {
      return {
        throttle: 0,
        brake: 0,
        steer: 0,
        driftHeld: false,
        hopJustPressed: false,
        fireJustPressed: false,
        fireBackward: false,
        respawnJustPressed: false,
        spectatePrevPressed: false,
        spectateNextPressed: false,
        spectateOrbitToggle: false,
      };
    }

    let throttle = this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0;
    let brake = this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0;
    let steer = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) steer -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) steer += 1;

    let driftHeld = this.keys.has('Space') || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    let fireDown = this.keys.has('KeyE') || this.keys.has('KeyF');
    let respawnDown = this.keys.has('KeyR');
    const specPrevDown = this.keys.has('BracketLeft') || this.keys.has('KeyQ');
    const specNextDown = this.keys.has('BracketRight');
    const orbitDown = this.keys.has('KeyC');

    // Gamepad API support (Xbox / PlayStation / Standard mapping)
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const gp of pads) {
      if (!gp || !gp.connected) continue;
      const ax0 = gp.axes[0] ?? 0;
      if (Math.abs(ax0) > 0.14) steer = Math.max(-1, Math.min(1, ax0));
      const rt = gp.buttons[7]?.value ?? 0;
      const btnA = gp.buttons[0]?.pressed ? 1 : 0;
      throttle = Math.max(throttle, rt, btnA);
      const lt = gp.buttons[6]?.value ?? 0;
      const btnB = gp.buttons[1]?.pressed ? 1 : 0;
      brake = Math.max(brake, lt, btnB);
      if (gp.buttons[5]?.pressed || gp.buttons[4]?.pressed) driftHeld = true;
      if (gp.buttons[2]?.pressed || gp.buttons[3]?.pressed) fireDown = true;
      if (gp.buttons[8]?.pressed) respawnDown = true;
      break;
    }

    const hopJustPressed = driftHeld && !this.prevDrift;
    const fireJustPressed = fireDown && !this.prevFire;
    const respawnJustPressed = respawnDown && !this.prevRespawn;
    const spectatePrevPressed = specPrevDown && !this.prevSpecPrev;
    const spectateNextPressed = specNextDown && !this.prevSpecNext;
    const spectateOrbitToggle = orbitDown && !this.prevOrbit;

    this.prevDrift = driftHeld;
    this.prevFire = fireDown;
    this.prevRespawn = respawnDown;
    this.prevSpecPrev = specPrevDown;
    this.prevSpecNext = specNextDown;
    this.prevOrbit = orbitDown;

    return {
      throttle,
      brake,
      steer,
      driftHeld,
      hopJustPressed,
      fireJustPressed,
      fireBackward: brake > 0.5,
      respawnJustPressed,
      spectatePrevPressed,
      spectateNextPressed,
      spectateOrbitToggle,
    };
  }
}
