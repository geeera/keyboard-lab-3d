import { type BufferGeometry, ExtrudeGeometry, PlaneGeometry, Shape } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const GAP = 0.06;
export const CAP_HEIGHT = 0.5;

function roundedRect(width: number, depth: number, radius: number): Shape {
  const x = width / 2;
  const y = depth / 2;
  const shape = new Shape();
  shape.moveTo(-x + radius, -y);
  shape.lineTo(x - radius, -y).absarc(x - radius, -y + radius, radius, -Math.PI / 2, 0);
  shape.lineTo(x, y - radius).absarc(x - radius, y - radius, radius, 0, Math.PI / 2);
  shape.lineTo(-x + radius, y).absarc(-x + radius, y - radius, radius, Math.PI / 2, Math.PI);
  shape.lineTo(-x, -y + radius).absarc(-x + radius, -y + radius, radius, Math.PI, Math.PI * 1.5);
  return shape;
}

/** Flat slab lying on the ground plane, with its bottom at y = 0. */
export function slab(width: number, depth: number, height: number, radius: number, bevel = 0.03, hole?: { width: number; depth: number; radius: number }): BufferGeometry {
  const shape = roundedRect(width - bevel * 2, depth - bevel * 2, radius);
  if (hole) shape.holes.push(roundedRect(hole.width + bevel * 2, hole.depth + bevel * 2, hole.radius));
  const geometry = new ExtrudeGeometry(shape, {
    depth: height - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: 12,
  });
  return geometry.rotateX(-Math.PI / 2).translate(0, bevel, 0);
}

/** A keycap is a rounded box whose top is narrower than its base and slightly dished. */
export function keycap(width: number): BufferGeometry {
  const capWidth = width - GAP;
  const capDepth = 1 - GAP;
  const geometry = new RoundedBoxGeometry(capWidth, CAP_HEIGHT, capDepth, 5, 0.085);
  const position = geometry.getAttribute('position');
  for (let index = 0; index < position.count; index += 1) {
    const height = position.getY(index) / CAP_HEIGHT + 0.5;
    const inset = 0.13 * height;
    const x = position.getX(index) * (1 - (inset * 2) / capWidth);
    const z = position.getZ(index) * (1 - (inset * 2) / capDepth) - 0.03 * height;
    position.setXYZ(index, x, position.getY(index), z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** Plane for a legend that samples one cell of the shared legend texture. */
export function legendPlane(column: number, row: number, columns: number, rows: number): BufferGeometry {
  const geometry = new PlaneGeometry(0.66, 0.66).rotateX(-Math.PI / 2);
  const uv = geometry.getAttribute('uv');
  for (let index = 0; index < uv.count; index += 1) {
    uv.setXY(index, (column + uv.getX(index)) / columns, 1 - (row + 1 - uv.getY(index)) / rows);
  }
  return geometry;
}
