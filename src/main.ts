import './style.css';
import { Vector3 } from 'three';
import type { Part } from './model/assembly';
import { type Build, buildFromHash, buildToHash, capSets, caseFinishes, type CapSet, type CaseFinish, priceOf, type SwitchType, switchTypes } from './model/build';
import { BOARD_WIDTH } from './model/layout';
import { Keyboard } from './scene/keyboard';
import { Stage } from './scene/stage';
import { KeySound } from './ui/key-sound';
import { renderOptions } from './ui/options';

const PARTS: readonly { readonly part: Part; readonly name: string }[] = [
  { part: 'caps', name: 'Keycaps' },
  { part: 'switches', name: 'Switches' },
  { part: 'plate', name: 'Plate' },
  { part: 'board', name: 'Circuit board' },
  { part: 'case', name: 'Case' },
];
const ASSEMBLY_SECONDS = 2.8;

function requireElement<T extends HTMLElement>(id: string, type: new () => T): T {
  const element = document.getElementById(id);
  if (!(element instanceof type)) throw new Error(`Missing element #${id}`);
  return element;
}

async function start(): Promise<void> {
  const canvas = requireElement('scene', HTMLCanvasElement);
  const slider = requireElement('assembly', HTMLInputElement);
  const assembleButton = requireElement('assemble', HTMLButtonElement);
  const labels = requireElement('labels', HTMLElement);
  const isMotionReduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  let build = buildFromHash(location.hash);
  let progress = isMotionReduced ? 1 : 0;
  let targetProgress = 1;
  let freeWidth = innerWidth;
  const keyboard = new Keyboard(build);
  const sound = new KeySound();

  const partLabels = PARTS.map(({ part, name }) => {
    const label = document.createElement('span');
    label.textContent = name;
    labels.append(label);
    return { part, label };
  });

  const stage = new Stage(canvas, {
    onFrame: (delta) => {
      const distance = targetProgress - progress;
      if (distance !== 0) {
        const step = isMotionReduced ? 1 : delta / ASSEMBLY_SECONDS;
        progress = Math.abs(distance) <= step ? targetProgress : progress + Math.sign(distance) * step;
        keyboard.setProgress(progress);
        stage.setAssembly(progress);
        slider.valueAsNumber = progress;
      }
      const areKeysMoving = keyboard.update(delta);
      return progress !== targetProgress || areKeysMoving;
    },
    onRendered: () => {
      labels.style.opacity = String(Math.max(0, 1 - progress * 3));
      if (progress > 0.34) return;
      for (const { part, label } of partLabels) {
        const { x, y } = stage.project(new Vector3(BOARD_WIDTH / 2 + 0.5, keyboard.heightOf(part), 2.4));
        label.style.transform = `translate(${Math.min(x, freeWidth - label.offsetWidth - 12)}px, ${y}px) translateY(-50%)`;
      }
    },
  });
  stage.scene.add(keyboard.root);
  keyboard.setProgress(progress);
  stage.setAssembly(progress);

  const panel = requireElement('panel', HTMLElement);
  const narrowScreen = matchMedia('(max-width: 760px)');
  const fitToPanel = (): void => {
    freeWidth = narrowScreen.matches ? innerWidth : panel.offsetLeft;
    stage.setRightInset(innerWidth - freeWidth);
  };
  addEventListener('resize', fitToPanel);
  fitToPanel();

  function update(patch: Partial<Build>): void {
    build = { ...build, ...patch };
    keyboard.applyBuild(build);
    stage.setRoomColor(build.caps.room);
    showBuild();
    history.replaceState(null, '', `#${buildToHash(build)}`);
  }

  function showBuild(): void {
    document.body.style.backgroundColor = build.caps.room;
    requireElement('price', HTMLElement).textContent = `$${priceOf(build)}`;
    requireElement('feel', HTMLElement).textContent = build.switches.feel;
  }

  function setTarget(value: number): void {
    targetProgress = value;
    document.body.classList.toggle('apart', value < 0.5);
    assembleButton.textContent = value === 1 ? 'Take apart' : 'Put together';
    stage.invalidate();
  }

  function press(code: string): void {
    if (!keyboard.setPressed(code, true)) return;
    sound.play(build.switches);
    stage.invalidate();
  }

  function release(code: string): void {
    if (keyboard.setPressed(code, false)) stage.invalidate();
  }

  renderOptions<CapSet>({
    container: requireElement('caps', HTMLElement), options: capSets, selectedId: build.caps.id,
    swatch: ({ alpha, modifier, accent }) => [alpha, modifier, accent], onSelect: (caps) => update({ caps }),
  });
  renderOptions<CaseFinish>({
    container: requireElement('finish', HTMLElement), options: caseFinishes, selectedId: build.finish.id,
    swatch: ({ color }) => [color], onSelect: (finish) => update({ finish }),
  });
  renderOptions<SwitchType>({
    container: requireElement('switches', HTMLElement), options: switchTypes, selectedId: build.switches.id,
    swatch: ({ stem }) => [stem],
    onSelect: (switches) => {
      update({ switches });
      sound.play(switches);
    },
  });

  slider.addEventListener('input', () => {
    progress = slider.valueAsNumber;
    setTarget(progress);
    keyboard.setProgress(progress);
    stage.setAssembly(progress);
  });
  slider.addEventListener('change', () => setTarget(slider.valueAsNumber < 0.5 ? 0 : 1));
  assembleButton.addEventListener('click', () => setTarget(targetProgress === 1 ? 0 : 1));

  addEventListener('keydown', (event) => {
    // Controls keep their own keyboard behaviour, and shortcuts stay with the browser.
    const isControl = event.target instanceof HTMLInputElement || event.target instanceof HTMLButtonElement;
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || isControl) return;
    if (['Space', 'Slash', 'Quote'].includes(event.code)) event.preventDefault();
    press(event.code);
  });
  addEventListener('keyup', (event) => release(event.code));
  addEventListener('blur', () => {
    keyboard.releaseAll();
    stage.invalidate();
  });

  const caps = keyboard.root.children.filter(({ userData }) => 'code' in userData);
  canvas.addEventListener('pointerdown', (event) => {
    const code = stage.pick(event, caps)?.userData['code'];
    if (typeof code !== 'string') return;
    press(code);
    addEventListener('pointerup', () => release(code), { once: true });
    addEventListener('pointercancel', () => release(code), { once: true });
  });

  stage.setRoomColor(build.caps.room, true);
  showBuild();
  // Legends are drawn on a canvas, which does not wait for web fonts by itself.
  try {
    await document.fonts.load('600 66px "Outfit Variable"');
    keyboard.applyBuild(build);
    stage.invalidate();
  } catch (error) {
    // The legends are already drawn in the fallback font, so the demo can go on.
    console.warn('The legend font did not load', error);
  }
}

try {
  await start();
} catch (error) {
  console.error(error);
  document.body.classList.add('unsupported');
}
