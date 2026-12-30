# Iconic architecture and cinema spaces in 3D

Live interactive WebGL application: [https://zzgtylor.github.io/pascal-iconic-spaces/](https://zzgtylor.github.io/pascal-iconic-spaces/) | [Pascal Max Native 3D Cloud Viewer](https://editor.pascal.app/s/pvg_uLP_CnL3DrpO6g0zmoyyW26WDEthLGSR2Pym97z2o_g)

You can explore famous architectural landmarks and cinema interiors in a zero-login 3D browser viewer. An autonomous coding agent authors each episode through `@pascal-app/cli` MCP tool calls, generates camera-aligned seasonal renders, and assembles a 24-second 1080p short film through ChatCut Desktop MCP.

![EP.01 Fallingwater autumn golden hour render](./public/episodes/ep01-fallingwater/renders/autumn-waterfall.jpg)

## Episode 01. Fallingwater by Frank Lloyd Wright

The live release reconstructs Frank Lloyd Wright's 1935 Kaufmann Residence over Bear Run in Pennsylvania. The script `scripts/build-fallingwater-mcp.mjs` executes 75 Pascal MCP tool calls and exports 127 scene nodes into `public/episodes/ep01-fallingwater/scene-build.json`.

Key spatial components in the 3D scene:

- **Level 0 (`-3.4 m`).** Bear Run sandstone waterfall ledge, plunge pool, stepping boulders, and four slanted concrete bolster piers.
- **Level 1 (`0.0 m`).** Great Room waxed flagstone floor, uncut native hearth boulder with a spherical Cherokee-red swinging kettle, mullion-free 90-degree mitered corner glass, East and West concrete cantilever terraces, north stone bridge, and 17 suspended treads descending through a glass hatch to the stream.
- **Level 2 (`3.2 m`).** Master suite, cross-axis 6.4-meter South concrete cantilever, dressing terrace, and perforated concrete trellis canopy.
- **Level 3 (`6.1 m`).** Study gallery, vertical Pottsville sandstone chimney core, and flat overhanging roof slab.

## Interactive viewer controls

Open the live viewer or append query parameters to jump to a preset state:

- **Default architectural materials.** [https://zzgtylor.github.io/pascal-iconic-spaces/](https://zzgtylor.github.io/pascal-iconic-spaces/)
- **Pascal MCP whitebox mode.** [https://zzgtylor.github.io/pascal-iconic-spaces/?style=whitebox](https://zzgtylor.github.io/pascal-iconic-spaces/?style=whitebox)
- **English UI and auto-guided camera tour.** [https://zzgtylor.github.io/pascal-iconic-spaces/?lang=en&tour=1](https://zzgtylor.github.io/pascal-iconic-spaces/?lang=en&tour=1)
- **Blue-hour dusk mood.** [https://zzgtylor.github.io/pascal-iconic-spaces/?season=dusk](https://zzgtylor.github.io/pascal-iconic-spaces/?season=dusk)
- **24-second ChatCut 1080p walkthrough film.** [https://zzgtylor.github.io/pascal-iconic-spaces/episodes/ep01-fallingwater/fallingwater-ep01-walkthrough-24s.mp4](https://zzgtylor.github.io/pascal-iconic-spaces/episodes/ep01-fallingwater/fallingwater-ep01-walkthrough-24s.mp4)

Inside the viewer, you can switch between four seasonal lighting moods, slice individual floors from `L0` through `L3`, drag the vertical explode slider to separate all four levels, and pull the split curtain across the canvas to compare the live WebGL model against four camera-matched AI photographs.

## Planned 10-episode catalog

Click **10-Episode Series** in the top bar to preview the full production lineup:

1. **EP.01 (Live).** Fallingwater by Frank Lloyd Wright, 1935.
2. **EP.02.** Villa Savoye by Le Corbusier, 1931.
3. **EP.03.** Park Family Residence from *Parasite*, 2019.
4. **EP.04.** Monica's Apartment 20 from *Friends*, 1994.
5. **EP.05.** Kusakabe House from *My Neighbor Totoro*, 1988.
6. **EP.06.** Farnsworth House by Ludwig Mies van der Rohe, 1951.
7. **EP.07.** Portal Hall and Calcifer Hearth from *Howl's Moving Castle*, 2004.
8. **EP.08.** Barcelona Pavilion by Ludwig Mies van der Rohe, 1929.
9. **EP.09.** Atrium Lobby from *The Grand Budapest Hotel*, 2014.
10. **EP.10.** Church of the Light by Tadao Ando, 1989.

## Run and rebuild locally

Install dependencies and start the local development server:

```bash
	npm install
	npm run dev
```

Regenerate the 127-node Fallingwater scene graph from scratch through `@pascal-app/cli` MCP:

```bash
	npm run mcp:ep01
```

Run the Vitest unit suite and production TypeScript build:

```bash
	npm test
	npm run build
```

## Author and contact

Built by Tylor (`@ZzgTylor`). Reach out for custom 3D spatial web showcases, architectural digital twins, or AI + 3D workflow collaborations:

- X: [https://x.com/ZzgTylor](https://x.com/ZzgTylor)
- Email: [fiee973939@gmail.com](mailto:fiee973939@gmail.com)
- Phone and WhatsApp: [+1 (448) 442-6128](https://wa.me/14484426128)
- GitHub: [https://github.com/zzgtylor](https://github.com/zzgtylor)

## License

MIT. See [LICENSE](./LICENSE).
