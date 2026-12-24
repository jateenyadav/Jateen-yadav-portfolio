# Jateen Yadav — portfolio

Portfolio of **Jateen Yadav**, Full Stack · Flutter · AI/LLM engineer.
**Live:** [jateenyadav.netlify.app](https://jateenyadav.netlify.app)

[![Portfolio demo: the portrait prints from real code, then a tour of the themes: Level Up, Chess, Orbit, Prism and Retro](docs/demo.gif)](docs/demo.mp4)

▶ [Watch the 21-second demo with sound](docs/demo.mp4)

One site, **15 switchable themes**. Open the **Theme** button (bottom right) to pick one. Every theme reads the same content file, so links, résumé, projects and experience always match.

## The themes

| | Theme | Idea |
|---|---|---|
| <img src="docs/themes/noir.jpg" width="240" alt="Noir theme"> | **Noir** (default) | A film-noir editorial cut: ink black, bone type and one ember accent. A short 00→100 intro, my name set huge in a display serif, and my portrait printed in WebGL that ripples like liquid under the cursor. The about sheet slides up over the hero like a curtain, the projects scroll sideways with their demo videos, the tools marquee leans with your scroll speed, and project stills trail the cursor at the contact section. |
| <img src="docs/themes/kinetic.jpg" width="240" alt="Kinetic theme"> | **Kinetic** | Swiss grid meets moving type: paper white, black ink and one signal red, on twelve column lines that draw in as the page loads. My name snaps into the grid letter by letter, then the grid splits open. The name fills the screen edge to edge; its letters thin and narrow as the cursor comes near and stretch or squash with scroll speed. Hover a project for a floating video, click it for a full-screen case behind a curtain wipe. A rotating badge and a tools marquee that follows your scroll, years that count up, and a big **Hello** you can drag and fling. |
| <img src="docs/themes/gallery.jpg" width="240" alt="Gallery theme"> | **Gallery** | A white-cube exhibition you walk through (Three.js). A spotlight sweeps on, my name rises on the title wall, and the camera steps into a curved hall where each project hangs as a playing video. Scroll to walk past the works; they bend and split colour a little when you scroll fast. Hover a work to light it, click to walk up to it and open its wall text. After the hall: a statement that lights up word by word, tool plaques on a green wall, a catalogue of my roles and a dark room with my email set large and a live clock. On phones, with reduced motion or without WebGL it becomes a calm framed gallery with every work and fact in place. |
| <img src="docs/themes/assembly.jpg" width="240" alt="Assembled theme"> | **Assembled** | Assembly line × print shop. My portrait is printed as halftone dots, and every dot is one character of my real source code. A loupe reads the code under your cursor. Has a **New look** button that restyles the page with a new random style every time. |
| <img src="docs/themes/levelup.jpg" width="240" alt="Level Up theme"> | **Level Up** | My career as a retro video game, in the same "Level Up" look as my LifeOS app. Sections are levels, projects are quests and experience is a save file. Pixel-art avatar made from my photo, XP bar, pixel confetti and **LEVEL UP!** banners. Try ↑ ↑ ↓ ↓ ← → ← → B A. |
| <img src="docs/themes/chess.jpg" width="240" alt="Chess theme"> | **Chess** | My original chessboard portfolio, kept as it was: same markup, original stylesheets in `src/themes/chess/styles/`, its own dark / light switch. Only the content is updated. |
| <img src="docs/themes/mono.jpg" width="240" alt="Mono theme"> | **Mono** | Black and white. A 3D photo card that tilts with the pointer, and a drawn crowd in the footer whose eyes follow you. Light and dark modes. |
| <img src="docs/themes/orbit.jpg" width="240" alt="Orbit theme"> | **Orbit** | A live 3D solar system (Three.js). I'm the sun, my five skill areas are planets, and scrolling flies the camera from planet to planet. |
| <img src="docs/themes/signal.jpg" width="240" alt="Signal theme"> | **Signal** | Thousands of particles that move into new shapes for each section as you scroll. Move the cursor through them. |
| <img src="docs/themes/flow.jpg" width="240" alt="Flow theme"> | **Flow** | A drop of liquid metal (WebGL) that you can stir with the cursor. It changes shape for each project. |
| <img src="docs/themes/prism.jpg" width="240" alt="Prism theme"> | **Prism** | Light theme with real glass. Pieces refract the page, and a lens glides over the project videos. |
| <img src="docs/themes/atlas.jpg" width="240" alt="Atlas theme"> | **Atlas** | A live globe of where the work goes: Gurugram home base, production releases with teams in Japan and Europe, a marketing portfolio in Dubai. Drag to spin it. |
| <img src="docs/themes/blocks.jpg" width="240" alt="Blocks theme"> | **Blocks** | A tiny 3D island where each project is a building. Scroll to fly around, tap a building to visit it, and watch the clock go from morning to night. |
| <img src="docs/themes/retro.jpg" width="240" alt="Retro theme"> | **Retro** | A 1980s computer on a desk. Its screen is a real terminal: type `help`, `projects` or `contact`, or just scroll. Green or amber screen. |
| <img src="docs/themes/liquid.jpg" width="240" alt="Liquid theme"> | **Liquid** | A full screen of liquid chrome (WebGL) that ripples behind your cursor and leaves a glowing orange wake. It changes as you scroll: a whirlpool behind the projects, long bands behind the tools, and at the end it pulls into a ball around my email. Project videos turn to liquid under the cursor. |

Link to a theme directly with `?theme=<id>`, e.g. [`?theme=levelup`](https://jateenyadav.netlify.app/?theme=levelup) or [`?theme=chess`](https://jateenyadav.netlify.app/?theme=chess).
Theme ids: `noir`, `kinetic`, `gallery`, `assembly`, `levelup`, `chess`, `mono`, `orbit`, `signal`, `flow`, `prism`, `atlas`, `blocks`, `retro`, `liquid`.

## Works on phones

![All 11 themes on a 390px phone](docs/themes/phones.jpg)

Every theme is built for phones as well as desktops, and checked in a real browser (Playwright) at 320, 360, 375, 390 and 430 px wide and on a 768 px tablet:

- No sideways scrolling and no console errors on any theme at any size.
- Text links get a 44 px touch area on touch screens (the extra padding is pulled back with a negative margin, so nothing moves).
- On phones the Theme button shrinks to a small icon so it covers as little of the page as possible.
- The 3D scenes frame themselves for the screen: on short phones (like the iPhone SE) the solar system and the glass move into the space under the text.
- No WebGL? The 3D themes fall back to a drawn version. Reduced motion is respected: animations stop and values show at once.

## How themes work

```
src/data/content.ts      ← all facts (projects, roles, stacks). Edit once, every theme updates.
src/theme/registry.ts    ← the list of themes: name, colours, lazy loader
src/theme/ThemeRoot.tsx  ← loads only the active theme; circular view transition on switch
src/theme/ThemeIcon.tsx  ← the small picture of each theme in the Theme menu
src/themes/<id>/         ← one theme: its own components, scene and one stylesheet
src/shared/              ← shared WebGL stage, project video player, small helpers
```

- **Code-split:** visitors download only the theme they're looking at. The heavy 3D code (Three.js) loads only for the 3D themes.
- **No style clashes:** each theme's CSS is imported with `?inline` and mounted only while that theme is on screen (`useThemeStyles`).
- **No flash:** a tiny inline script in `index.html` paints the theme's background before any JS loads.
- The site-level choice lives on `<html data-skin>`. The chess skin keeps its original `data-theme="dark|light"` switch.
- A new visit opens on Noir. The choice is kept for the browser tab (`sessionStorage`), and `?theme=` links override it.
- Project demos are real, silent videos (`public/media/`) that only download and play while on screen; reduced motion or data saver shows the poster frame instead.

**Add a theme:** create `src/themes/<id>/index.tsx` (default-export the page, call `useThemeStyles(css, '<id>')`), add an entry to `THEMES` in `registry.ts`, add its background colour to the boot script in `index.html`, and draw its menu icon in `ThemeIcon.tsx`.

## How the Assembled portrait works

1. `public/portrait.jpg` is drawn onto an off-screen canvas at grid size (84×84 desktop, 66×66 mobile).
2. Brightness becomes ink coverage, with a contrast stretch and an unsharp mask so eyes, brows and beard keep the likeness.
3. Each cell becomes a dot whose radius grows with coverage; rows print one after another behind an animated print head.
4. `src/data/code.ts` holds ~17.5k characters from my public repos. Cell *i* is character *i*, so the loupe shows real code and names the exact file and line.

The Level Up avatar is made from the same photo by [`scripts/levelup-avatar.py`](scripts/levelup-avatar.py): background removed, 72×72 pixels, 20 colours, black outline.

## Stack

React 19 · TypeScript · Vite · Three.js / WebGL · Canvas 2D · GSAP (ScrollTrigger, SplitText) · Lenis · View Transitions API · Playwright (visual checks). Hosted on Netlify.

## Run it

```bash
npm install
npm run dev       # local dev server
npm run build     # type-check + production build → dist/
npm run shots     # refresh project screenshots (Playwright)
```

## Edit content

Shared facts (email, links, résumé, projects, experience) live in [`src/data/content.ts`](src/data/content.ts). The chess theme's longer copy (experience write-ups, skills, certificates) lives in `src/themes/chess/ChessboardHero.tsx`, as in the original site. To change the photo, replace `public/portrait.jpg` (square, plain light background works best) and re-run `scripts/levelup-avatar.py` for the pixel avatar.
