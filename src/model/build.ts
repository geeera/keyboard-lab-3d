export interface Option {
  readonly id: string;
  readonly name: string;
  /** Whole US dollars. */
  readonly price: number;
}

export interface CapSet extends Option {
  readonly alpha: string;
  readonly modifier: string;
  readonly accent: string;
  readonly alphaLegend: string;
  readonly modifierLegend: string;
  readonly accentLegend: string;
  /** Colour of the room around the keyboard. */
  readonly room: string;
}

export interface CaseFinish extends Option {
  readonly color: string;
  readonly metalness: number;
  readonly roughness: number;
}

export interface SwitchType extends Option {
  readonly stem: string;
  readonly feel: string;
  /** Centre frequency of the key sound in hertz. */
  readonly pitch: number;
  readonly hasClick: boolean;
}

export const capSets = [
  { id: 'borsch', name: 'Borsch', price: 90, alpha: '#fff3e4', modifier: '#a3173f', accent: '#ff5a36', alphaLegend: '#8b1236', modifierLegend: '#ffd9cf', accentLegend: '#fff3e4', room: '#f4a3ad' },
  { id: 'tram', name: 'Night tram', price: 95, alpha: '#323a73', modifier: '#1b2048', accent: '#ffd12e', alphaLegend: '#dfe4ff', modifierLegend: '#9fabf0', accentLegend: '#1b2048', room: '#7c8cf5' },
  { id: 'moss', name: 'Moss', price: 90, alpha: '#eef0dc', modifier: '#35594a', accent: '#f08a3c', alphaLegend: '#28463a', modifierLegend: '#dfe9cf', accentLegend: '#fff6e8', room: '#a9c99b' },
  { id: 'salt', name: 'Salt', price: 80, alpha: '#ffffff', modifier: '#dfe5ec', accent: '#1f6dff', alphaLegend: '#27323f', modifierLegend: '#4b5a6b', accentLegend: '#ffffff', room: '#b9d6ee' },
] as const satisfies readonly CapSet[];

export const caseFinishes = [
  { id: 'silver', name: 'Silver', price: 160, color: '#d9dce0', metalness: 0.85, roughness: 0.34 },
  { id: 'graphite', name: 'Graphite', price: 160, color: '#3a3d43', metalness: 0.8, roughness: 0.42 },
  { id: 'brass', name: 'Brass', price: 240, color: '#d9a441', metalness: 1, roughness: 0.28 },
  { id: 'white', name: 'Powder white', price: 145, color: '#f7f5f0', metalness: 0, roughness: 0.6 },
] as const satisfies readonly CaseFinish[];

export const switchTypes = [
  { id: 'linear', name: 'Linear', price: 35, stem: '#e5342b', feel: 'Smooth and quiet', pitch: 950, hasClick: false },
  { id: 'tactile', name: 'Tactile', price: 40, stem: '#a8693a', feel: 'A soft bump', pitch: 1500, hasClick: false },
  { id: 'clicky', name: 'Clicky', price: 40, stem: '#2f7de0', feel: 'Your colleagues will know', pitch: 2400, hasClick: true },
] as const satisfies readonly SwitchType[];

export interface Build {
  readonly caps: CapSet;
  readonly finish: CaseFinish;
  readonly switches: SwitchType;
}

export const defaultBuild: Build = { caps: capSets[0], finish: caseFinishes[0], switches: switchTypes[1] };

export const priceOf = ({ caps, finish, switches }: Build): number => caps.price + finish.price + switches.price;

const byId = <T extends Option>(options: readonly T[], id: string | undefined, fallback: T): T =>
  options.find((option) => option.id === id) ?? fallback;

/** The hash holds plain words separated by dashes, for example #tram-brass-clicky. */
export const buildToHash = ({ caps, finish, switches }: Build): string => `${caps.id}-${finish.id}-${switches.id}`;

export function buildFromHash(hash: string): Build {
  const [caps, finish, switches] = hash.replace(/^#/, '').split('-');
  return {
    caps: byId<CapSet>(capSets, caps, defaultBuild.caps),
    finish: byId<CaseFinish>(caseFinishes, finish, defaultBuild.finish),
    switches: byId<SwitchType>(switchTypes, switches, defaultBuild.switches),
  };
}
