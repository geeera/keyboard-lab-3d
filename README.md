# Keyboard lab

A 3D keyboard configurator. The keyboard assembles from its parts, changes colours and can be typed on with a real keyboard.

Pet project. Nothing is for sale.

## What is inside

- **Assembly timeline.** One number from 0 to 1 drives every part, so the slider, the button and the intro share the same code. Tests check that the parts never pass through each other.
- **Procedural model.** No model files: the case, keycaps and circuit board are built in code, and the legends share one texture.
- **Drawing on demand.** A frame is rendered only when something changes, so an idle page does not use the GPU.
- **Synthesised sound.** Each switch type has its own sound made with the Web Audio API.
- The chosen build is kept in the address bar, and the options are native radio buttons.

```sh
npm install
npm run dev
npm test
```

## Stack

Three.js, TypeScript, Web Audio, Vite, Vitest
