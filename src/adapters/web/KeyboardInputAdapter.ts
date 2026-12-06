import type { IInputAdapter } from '../interfaces';
import { createEmptyRawInput, type RawPlayerInput } from '../../core/types/InputTypes';

export class KeyboardInputAdapter implements IInputAdapter {
  private pressed = new Set<string>();
  private controlStyles: ['CLASSIC' | 'SIMPLE', 'CLASSIC' | 'SIMPLE'] = ['CLASSIC', 'CLASSIC'];

  public setControlStyle(player: 1 | 2, style: 'CLASSIC' | 'SIMPLE'): void {
    this.controlStyles[player - 1] = style;
  }

  private readonly onKeyDown = (e: KeyboardEvent): void => {
    this.pressed.add(e.code);
    if (
      ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(
        e.code
      )
    ) {
      e.preventDefault();
    }
  };

  private readonly onKeyUp = (e: KeyboardEvent): void => {
    this.pressed.delete(e.code);
  };

  private readonly onBlur = (): void => {
    this.pressed.clear();
  };

  public attach(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
  }

  public detach(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
  }

  public pollPlayer1(): RawPlayerInput {
    const p = this.pressed;
    return {
      dir: {
        left: p.has('KeyA'),
        right: p.has('KeyD'),
        up: p.has('KeyW'),
        down: p.has('KeyS'),
      },
      buttons: {
        L: p.has('KeyU'),
        M: p.has('KeyI'),
        H: p.has('KeyO'),
        S: p.has('KeyJ'),
        throwMacro: p.has('Space'),
        simpleSpecial: this.controlStyles[0] === 'SIMPLE' && p.has('KeyK'),
      },
    };
  }

  public pollPlayer2(): RawPlayerInput {
    const p = this.pressed;
    const base = createEmptyRawInput();
    base.dir = {
      left: p.has('ArrowLeft'),
      right: p.has('ArrowRight'),
      up: p.has('ArrowUp'),
      down: p.has('ArrowDown'),
    };
    base.buttons = {
      L: p.has('Numpad1') || p.has('Comma'),
      M: p.has('Numpad2') || p.has('Period'),
      H: p.has('Numpad3') || p.has('Slash'),
      S: p.has('Numpad0') || p.has('Semicolon'),
      throwMacro: p.has('NumpadEnter') || p.has('Quote'),
      simpleSpecial: this.controlStyles[1] === 'SIMPLE' && (p.has('NumpadDecimal') || p.has('Backslash')),
    };
    return base;
  }
}
