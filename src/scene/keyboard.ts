import {
  BoxGeometry, type BufferGeometry, Color, CylinderGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial,
} from 'three';
import { liftOf, type Part } from '../model/assembly';
import type { Build, CapSet } from '../model/build';
import { BOARD_DEPTH, BOARD_WIDTH, type Key, type KeyGroup, keys } from '../model/layout';
import { CAP_HEIGHT, keycap, legendPlane, slab } from './geometry';
import { ATLAS_COLUMNS, LegendAtlas } from './legend-atlas';

const RIM = 0.34;
const REST = { board: 0.28, plate: 0.52, switches: 0.74, caps: 1.12 } as const;
const KEY_TRAVEL = 0.2;
const PRESS_SPEED = 26;

interface KeyPiece {
  readonly key: Key;
  readonly cap: Mesh;
  /** 0..1 position in the assembly wave, from the left edge to the right one. */
  readonly order: number;
  isDown: boolean;
  depth: number;
}

const legendColor = (caps: CapSet, group: KeyGroup): string =>
  ({ alpha: caps.alphaLegend, modifier: caps.modifierLegend, accent: caps.accentLegend })[group];

export class Keyboard {
  readonly root = new Group();
  private readonly caseMaterial = new MeshPhysicalMaterial({ clearcoat: 0.25, clearcoatRoughness: 0.4 });
  private readonly capMaterials: Readonly<Record<KeyGroup, MeshStandardMaterial>> = {
    alpha: new MeshStandardMaterial({ roughness: 0.62 }),
    modifier: new MeshStandardMaterial({ roughness: 0.62 }),
    accent: new MeshStandardMaterial({ roughness: 0.62 }),
  };
  private readonly stemMaterial = new MeshStandardMaterial({ roughness: 0.4 });
  private readonly atlas = new LegendAtlas(keys.length);
  private readonly board: Mesh;
  private readonly plate: Mesh;
  private readonly housings: InstancedMesh;
  private readonly stems: InstancedMesh;
  private readonly pieces: readonly KeyPiece[];
  private readonly byCode: ReadonlyMap<string, KeyPiece>;
  private readonly matrix = new Matrix4();
  private progress = 0;

  constructor(build: Build) {
    const width = BOARD_WIDTH + 0.12;
    const depth = BOARD_DEPTH + 0.12;
    const outer = { width: width + RIM * 2, depth: depth + RIM * 2 };

    this.addMesh(slab(outer.width, outer.depth, 0.24, 0.42, 0.06), this.caseMaterial).position.y = -0.02;
    this.addMesh(slab(outer.width, outer.depth, 1.0, 0.42, 0.06, { width, depth, radius: 0.12 }), this.caseMaterial).position.y = 0.1;

    this.board = this.addMesh(slab(width - 0.1, depth - 0.1, 0.09, 0.1, 0.01), new MeshStandardMaterial({ color: '#12684a', roughness: 0.5 }));
    this.addBoardDetails(this.board);
    this.plate = this.addMesh(slab(width - 0.04, depth - 0.04, 0.09, 0.1, 0.015), new MeshStandardMaterial({ color: '#c9ccd1', metalness: 0.9, roughness: 0.38 }));

    this.housings = new InstancedMesh(new BoxGeometry(0.72, 0.42, 0.72), new MeshStandardMaterial({ color: '#25272b', roughness: 0.5 }), keys.length);
    this.stems = new InstancedMesh(new BoxGeometry(0.3, 0.26, 0.3), this.stemMaterial, keys.length);
    for (const mesh of [this.housings, this.stems]) {
      mesh.castShadow = true;
      // Instances travel far from their starting bounds while the keyboard comes apart.
      mesh.frustumCulled = false;
      this.root.add(mesh);
    }

    const geometries = new Map<number, BufferGeometry>();
    const legendMaterial = new MeshBasicMaterial({ map: this.atlas.texture, transparent: true, depthWrite: false, toneMapped: false });
    this.pieces = keys.map((key, index) => {
      const geometry = geometries.get(key.width) ?? keycap(key.width);
      geometries.set(key.width, geometry);
      const cap = this.addMesh(geometry, this.capMaterials[key.group]);
      cap.position.set(key.x, 0, key.z);
      cap.userData['code'] = key.code;
      const plane = new Mesh(
        legendPlane(index % ATLAS_COLUMNS, Math.floor(index / ATLAS_COLUMNS), ATLAS_COLUMNS, this.atlas.rows),
        legendMaterial,
      );
      plane.position.set(0, CAP_HEIGHT / 2 + 0.004, -0.03);
      cap.add(plane);
      const order = (key.x / BOARD_WIDTH + 0.5) * 0.85 + (key.row / BOARD_DEPTH) * 0.15;
      return { key, cap, order, isDown: false, depth: 0 };
    });
    this.byCode = new Map(this.pieces.map((piece) => [piece.key.code, piece]));
    this.applyBuild(build);
  }

  applyBuild({ caps, finish, switches }: Build): void {
    this.caseMaterial.color = new Color(finish.color);
    this.caseMaterial.metalness = finish.metalness;
    this.caseMaterial.roughness = finish.roughness;
    this.capMaterials.alpha.color = new Color(caps.alpha);
    this.capMaterials.modifier.color = new Color(caps.modifier);
    this.capMaterials.accent.color = new Color(caps.accent);
    this.stemMaterial.color = new Color(switches.stem);
    this.atlas.draw(keys.map(({ legend, group }) => ({ text: legend, color: legendColor(caps, group) })));
  }

  setProgress(progress: number): void {
    this.progress = progress;
    this.place();
  }

  /** Returns false for keys this layout does not have. */
  setPressed(code: string, isDown: boolean): boolean {
    const piece = this.byCode.get(code);
    if (!piece) return false;
    piece.isDown = isDown;
    return true;
  }

  releaseAll(): void {
    for (const piece of this.pieces) piece.isDown = false;
  }

  /** Moves pressed keys. Returns true while something is still in motion. */
  update(deltaSeconds: number): boolean {
    let isMoving = false;
    const blend = 1 - Math.exp(-PRESS_SPEED * deltaSeconds);
    for (const piece of this.pieces) {
      const target = piece.isDown ? 1 : 0;
      if (piece.depth === target) continue;
      piece.depth += (target - piece.depth) * blend;
      if (Math.abs(target - piece.depth) < 0.004) piece.depth = target;
      isMoving = true;
    }
    if (isMoving) this.place();
    return isMoving;
  }

  /** Height of a part's reference point, used to anchor its label. */
  heightOf(part: Part): number {
    return part === 'case' ? 0.5 : REST[part] + liftOf(part, this.progress, part === 'switches' || part === 'caps' ? 1 : 0);
  }

  private place(): void {
    this.board.position.y = REST.board + liftOf('board', this.progress);
    this.plate.position.y = REST.plate + liftOf('plate', this.progress);
    this.pieces.forEach(({ key, cap, order, depth }, index) => {
      const switchHeight = REST.switches + liftOf('switches', this.progress, order);
      const travel = depth * KEY_TRAVEL;
      this.housings.setMatrixAt(index, this.matrix.makeTranslation(key.x, switchHeight, key.z));
      this.stems.setMatrixAt(index, this.matrix.makeTranslation(key.x, switchHeight + 0.26 - travel, key.z));
      cap.position.y = REST.caps + liftOf('caps', this.progress, order) - travel;
    });
    this.housings.instanceMatrix.needsUpdate = true;
    this.stems.instanceMatrix.needsUpdate = true;
  }

  private addMesh(geometry: BufferGeometry, material: MeshStandardMaterial): Mesh {
    const mesh = new Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.root.add(mesh);
    return mesh;
  }

  private addBoardDetails(board: Mesh): void {
    const pads = new InstancedMesh(
      new CylinderGeometry(0.11, 0.11, 0.02, 20),
      new MeshStandardMaterial({ color: '#e9c46a', metalness: 0.9, roughness: 0.3 }),
      keys.length * 2,
    );
    keys.forEach(({ x, z }, index) => {
      pads.setMatrixAt(index * 2, this.matrix.makeTranslation(x - 0.25, 0.1, z - 0.18));
      pads.setMatrixAt(index * 2 + 1, this.matrix.makeTranslation(x + 0.18, 0.1, z - 0.3));
    });
    board.add(pads);
  }
}
