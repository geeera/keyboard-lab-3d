export type KeyGroup = 'alpha' | 'modifier' | 'accent';

export interface Key {
  /** KeyboardEvent.code of the matching physical key. */
  readonly code: string;
  readonly legend: string;
  readonly width: number;
  readonly group: KeyGroup;
  readonly row: number;
  /** Centre in key units; the board is centred on the origin. */
  readonly x: number;
  readonly z: number;
}

type Spec = readonly [code: string, legend: string, width?: number, group?: KeyGroup];

const letters = (text: string): Spec[] => [...text].map((letter) => [`Key${letter}`, letter] as const);
const digits: Spec[] = [...'1234567890'].map((digit) => [`Digit${digit}`, digit] as const);

const ROWS: readonly (readonly Spec[])[] = [
  [['Escape', 'Esc', 1, 'accent'], ...digits, ['Minus', '-'], ['Equal', '='], ['Backspace', 'Back', 2, 'modifier'], ['Delete', 'Del', 1, 'modifier']],
  [['Tab', 'Tab', 1.5, 'modifier'], ...letters('QWERTYUIOP'), ['BracketLeft', '['], ['BracketRight', ']'], ['Backslash', '\\', 1.5, 'modifier'], ['PageUp', 'PgUp', 1, 'modifier']],
  [['CapsLock', 'Caps', 1.75, 'modifier'], ...letters('ASDFGHJKL'), ['Semicolon', ';'], ['Quote', "'"], ['Enter', 'Enter', 2.25, 'accent'], ['PageDown', 'PgDn', 1, 'modifier']],
  [['ShiftLeft', 'Shift', 2.25, 'modifier'], ...letters('ZXCVBNM'), ['Comma', ','], ['Period', '.'], ['Slash', '/'], ['ShiftRight', 'Shift', 1.75, 'modifier'], ['ArrowUp', '↑', 1, 'accent'], ['End', 'End', 1, 'modifier']],
  [['ControlLeft', 'Ctrl', 1.25, 'modifier'], ['MetaLeft', 'Meta', 1.25, 'modifier'], ['AltLeft', 'Alt', 1.25, 'modifier'], ['Space', '', 6.25], ['AltRight', 'Alt', 1, 'modifier'], ['ContextMenu', 'Fn', 1, 'modifier'], ['ControlRight', 'Ctrl', 1, 'modifier'], ['ArrowLeft', '←', 1, 'accent'], ['ArrowDown', '↓', 1, 'accent'], ['ArrowRight', '→', 1, 'accent']],
];

export const BOARD_WIDTH = 16;
export const BOARD_DEPTH = ROWS.length;

export const keys: readonly Key[] = ROWS.flatMap((row, rowIndex) => {
  let left = -BOARD_WIDTH / 2;
  return row.map(([code, legend, width = 1, group = 'alpha']) => {
    const x = left + width / 2;
    left += width;
    return { code, legend, width, group, row: rowIndex, x, z: rowIndex - (BOARD_DEPTH - 1) / 2 };
  });
});
