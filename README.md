# Timestamp

A lightweight Figma plugin that stamps who, when, and why onto any frame.

Timestamp inserts a small, structured record into a selected Frame or Section: who created it, when, and an optional note. The date and time are system generated and locked, so the record stays honest. It is a design documentation tool, not a decorative one.

## What it does

- Date and time are system generated and locked, they cannot be edited after insertion
- "Created by" is pre-filled from your Figma account, with your avatar shown next to your name
- Add an optional note. Any links in the note become clickable, which is handy for tickets and specs
- Output is a tidy Auto Layout block in a monospace font, placed inside the top left of your frame

## How to use it

1. Select a Frame or Section
2. Run the Timestamp plugin
3. Adjust the name or add a note, then click Insert Timestamp

## Development

This plugin is written in TypeScript. The Figma plugin sandbox runs the compiled `code.js`, which is generated from `code.ts`.

```bash
npm install      # install dependencies
npm run build    # compile code.ts to code.js
npm run watch    # recompile on every save
```

To load it in Figma: Plugins, then Development, then Import plugin from manifest, and select `manifest.json`.

### Project structure

- `code.ts` plugin logic that runs in the Figma sandbox
- `ui.html` the plugin form (shown when the plugin opens)
- `manifest.json` plugin manifest, permissions, and network access
- `assets/` icon and Community cover art

## Permissions

- `currentuser` reads your Figma display name and avatar to render the stamp
- Network access is limited to Figma's own domains, used only to load your avatar image. Nothing is sent anywhere.
