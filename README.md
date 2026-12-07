# Celestial Peony Bouquet

An interactive 3D / 4D WebGL & Three.js bouquet experience featuring 12 individually sculpted Peonies in **Soft Romantic Pink**, **Golden Yellow**, **Deep Red**, and **Elegant Blue** blooming inside an enchanted deep-space cosmos.

## Launching Locally

```bash
cd c:\Users\fatih\Desktop\is\magical-peony-bouquet
npm install
npm run dev
```

Then open `http://localhost:5173` in a modern desktop browser.

## Music Playback ("Self Aware")

When launched via `npm run dev` or `npm run preview`, the local Vite middleware automatically streams:

`C:\Users\fatih\Music\Unstoppable Power Packed Anthems\Self Aware.mp3`

with HTTP Range support at `/local-audio/self-aware.mp3` and synchronizes petal breathing, glow pulses, nebula luminance, and particle sparkles to the live Web Audio frequency spectrum.

### Fallback File Selection

If the local audio file cannot be accessed directly (for example, if moved or served statically), a minimal **"Select Self Aware.mp3"** prompt appears at the top of the screen—or click the music note button in the bottom-right control bar at any time to choose the MP3 manually from your computer.

## Interactive Controls

- **Open Your Magical Bouquet**: Begins the cinematic camera glide, music playback, inner bud illumination, and sequential physical 3D petal unfolding.
- **Drag / Scroll**: Freely orbit and zoom around the bouquet in 3D.
- **Hover / Click any Peony**: Illuminates the flower and releases a fountain of color-matched luminous stars.
- **Bottom-Right Controls**: Pause/Resume music, choose an audio file, or replay the blooming choreography.
