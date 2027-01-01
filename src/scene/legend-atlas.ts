import { CanvasTexture, SRGBColorSpace } from 'three';

const CELL = 128;
export const ATLAS_COLUMNS = 10;

export interface Legend {
  readonly text: string;
  readonly color: string;
}

/** Draws all legends into one texture, so the whole set needs a single upload to the GPU. */
export class LegendAtlas {
  readonly texture: CanvasTexture;
  readonly rows: number;
  private readonly context: CanvasRenderingContext2D;

  constructor(count: number) {
    this.rows = Math.ceil(count / ATLAS_COLUMNS);
    const canvas = document.createElement('canvas');
    canvas.width = ATLAS_COLUMNS * CELL;
    canvas.height = this.rows * CELL;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas 2D is not available');
    this.context = context;
    this.texture = new CanvasTexture(canvas);
    this.texture.colorSpace = SRGBColorSpace;
    this.texture.anisotropy = 8;
  }

  draw(legends: readonly Legend[]): void {
    const { context } = this;
    context.clearRect(0, 0, context.canvas.width, context.canvas.height);
    context.textBaseline = 'middle';
    context.textAlign = 'center';
    legends.forEach(({ text, color }, index) => {
      context.fillStyle = color;
      context.font = `600 ${text.length > 1 ? 40 : 66}px "Outfit Variable", sans-serif`;
      context.fillText(text, (index % ATLAS_COLUMNS) * CELL + CELL / 2, Math.floor(index / ATLAS_COLUMNS) * CELL + CELL / 2, CELL - 8);
    });
    this.texture.needsUpdate = true;
  }
}
