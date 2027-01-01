import { describe, expect, it } from 'vitest';
import { liftOf, type Part } from './assembly';
import { buildFromHash, buildToHash, capSets, caseFinishes, defaultBuild, priceOf, switchTypes } from './build';
import { BOARD_DEPTH, BOARD_WIDTH, keys } from './layout';

describe('layout', () => {
  it('fills every row to the full width without gaps', () => {
    for (let row = 0; row < BOARD_DEPTH; row += 1) {
      const own = keys.filter((key) => key.row === row);
      expect(own.reduce((sum, { width }) => sum + width, 0)).toBe(BOARD_WIDTH);
      own.slice(1).forEach((key, index) => {
        const previous = own[index]!;
        expect(key.x - key.width / 2).toBeCloseTo(previous.x + previous.width / 2);
      });
    }
  });

  it('maps every key code once', () => {
    expect(new Set(keys.map(({ code }) => code)).size).toBe(keys.length);
  });
});

describe('assembly', () => {
  const parts: readonly Part[] = ['case', 'board', 'plate', 'switches', 'caps'];

  it('puts every piece exactly in place at the end', () => {
    for (const part of parts) for (const order of [0, 0.5, 1]) expect(liftOf(part, 1, order)).toBeCloseTo(0);
  });

  it('keeps the parts stacked in order at every moment', () => {
    for (let progress = 0; progress <= 1; progress += 0.02) {
      const lifts = parts.map((part) => liftOf(part, progress));
      expect([...lifts].sort((a, b) => a - b)).toEqual(lifts);
    }
  });
});

describe('build', () => {
  it('survives a round trip through the address bar', () => {
    const build = { caps: capSets[1], finish: caseFinishes[2], switches: switchTypes[2] };
    expect(buildFromHash(`#${buildToHash(build)}`)).toEqual(build);
  });

  it.each(['', '#', '#<script>-x-y', '#tram'])('falls back to known options for %s', (hash) => {
    expect(priceOf(buildFromHash(hash))).toBeGreaterThan(0);
  });

  it('adds up the price', () => {
    expect(priceOf(defaultBuild)).toBe(290);
  });
});
