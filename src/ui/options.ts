import type { Option } from '../model/build';

interface OptionGroup<T extends Option> {
  readonly container: HTMLElement;
  readonly options: readonly T[];
  readonly selectedId: string;
  /** Colours of the swatch, from left to right. */
  readonly swatch: (option: T) => readonly string[];
  readonly onSelect: (option: T) => void;
}

/** Native radio buttons, so arrow keys and screen readers work without extra code. */
export function renderOptions<T extends Option>({ container, options, selectedId, swatch, onSelect }: OptionGroup<T>): void {
  for (const option of options) {
    const input = document.createElement('input');
    input.type = 'radio';
    input.name = container.id;
    input.id = `${container.id}-${option.id}`;
    input.checked = option.id === selectedId;
    input.addEventListener('change', () => onSelect(option));

    const chip = document.createElement('i');
    const colors = swatch(option);
    chip.style.background = `linear-gradient(90deg, ${colors
      .map((color, index) => `${color} ${(index / colors.length) * 100}% ${((index + 1) / colors.length) * 100}%`)
      .join(', ')})`;

    const label = document.createElement('label');
    label.htmlFor = input.id;
    label.append(input, chip, option.name);
    container.append(label);
  }
}
