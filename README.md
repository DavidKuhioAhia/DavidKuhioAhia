# Marbling Tank

A water marbling simulator in the browser. Drop ink onto the bath, pull rakes
and needles through it, watch the water keep working it, and save the sheets
you like.

Open `index.html` — no build step, no dependencies, no server required.

![A nonpareil pattern made in the simulator](docs/nonpareil.jpg)

## The water

The bath is a real fluid. Every tool splits its gesture between an instantaneous
pull and a shove of momentum into a velocity field, and that field goes on
moving the ink for a few seconds after you let go — wakes trail the needle,
combed lines curl, a swirl drags the surrounding bath around with it before
everything settles. A `flowing` badge shows while the bath is still in motion.

**Flow** sets the split. At 0 the water is inert and every mark lands the
instant you make it — crisp, exact, and the fastest way to work. Turned up, more
of each stroke is handed to the water instead. **Viscosity** is how thick the
size is: thin sloshes for a while, thick grabs the ink and stops it sooner.

![A design worked with the water flowing](docs/flowing.jpg)

## Tools

| Tool | Shortcut | How it behaves |
| --- | --- | --- |
| **Drop** | `D` | Click to float a disc of colour; drag out from the centre to size it by hand. Each drop pushes everything already on the bath outward. |
| **Rake** | `R` | Drag to pull a comb through. The drag's direction and length are the direction and length of the pull. Tick *Single tine* for one needle instead of a full comb. |
| **Wavy** | `W` | The same comb, with each tine following a sine path instead of a straight one. |
| **Needle** | `S` | Freehand. The bath is dragged along with the point, and the mark depends on the path you took. |
| **Vortex** | `V` | Press where you want the centre, then circle the pointer around it. Keep going round to wind it tighter. |

Drops also take a **wobble**, which breaks up the perfect disc the way surface
tension does. The **finish** switches between *paper* (grain and a warm
vignette — the sheet lifted and dried) and *wet* (a liquid sheen, still on the
bath).

`Cmd/Ctrl+Z` undoes, `Shift+Cmd/Ctrl+Z` redoes, `[` and `]` resize the drop.

The **Patterns** buttons lay down traditional designs — stone, gel-git,
nonpareil, chevron, feather, wavy. They are recipes built from the same ordinary
drops and combs, so you can carry on working a pattern by hand afterwards, and
each one undoes as a single step.

## Saving

Designs are stored as **the list of strokes that made them**, not as pixels. So:

- a saved design is a few kilobytes, and stays editable after you reopen it;
- **Export PNG** re-runs those strokes at the requested size, refining the
  geometry as it goes, so a 4000 px export is genuinely sharp rather than an
  upscale of what's on screen;
- changing the bath's aspect ratio re-runs the design at the new shape.

Simulated time is recorded in history too, so a saved design replays the water
exactly — the fluid grid is a fixed size in tank units no matter how many pixels
are being rendered.

**Save to gallery** keeps designs in browser local storage (most recent 40).
**Download design** writes a `.marbling.json` you can keep or share, and
**Open design…** reads one back.

## How it works

The bath isn't a pixel buffer. It's a stack of closed polygonal curves, newest
on top, and colour lives in the geometry rather than in any grid. That's why the
colours stay perfectly crisp no matter how many times you comb them — real
marbling ink doesn't diffuse either, it just gets stretched.

Two things move those curves.

### The tool maps

Each tool applies a closed-form displacement to every vertex, following Lu,
Jaffer et al., *Mathematical Marbling*:

- **Drop** of radius `r` at `C` displaces every point outward, conserving area:

  `P' = C + (P − C)·√(1 + r²/|P − C|²)`

- **Tine** travelling along unit vector `A` drags points parallel to `A`, decaying
  with perpendicular distance `d` from the tine's path:

  `u = M·λ^(d/α)`

  A comb sums the contributions of its tines. Bending each tine path into a
  sinusoid before measuring `d` gives the wavy comb.

- **Needle** drags with a `z/(d + z)` falloff — long-tailed, like 2-D flow past a
  moving obstacle, so it pulls distant colour along instead of only shearing
  what it touches. Applied step by step along the gesture, since the mark
  depends on the path.

- **Vortex** rotates about a centre by an angle that falls off as a Gaussian in
  distance.

### The fluid

Alongside that, each tool pushes momentum into a velocity field solved with
Stam's *Stable Fluids* — semi-Lagrangian advection, viscous diffusion, and a
pressure projection that keeps the flow divergence-free. Curve vertices are
carried along it with midpoint integration.

Incompressibility is the part that matters. It is what stops ink bunching up or
tearing as it moves, and what turns a straight shove from a needle into the pair
of counter-rotating vortices that trail behind it. It is also why a drop injects
no momentum at all: an expanding disc of ink is exactly the area-conserving map
above, and a radial burst is pure divergence, which the projection would delete
anyway.

Each tool's momentum is injected with the same spatial profile as its
displacement, so Flow changes *when* ink moves without quietly changing the
shape or reach of the mark.

### Keeping it honest

Stretching pulls vertices apart, so after every operation each curve is
resampled: over-long edges are split, bunched-up vertices are dropped, and
curves dragged off the tank are discarded. Past a point budget the target edge
length relaxes so a heavily worked design degrades in detail rather than
grinding to a halt.

Drawing, not simulating, is the expensive part of an animated bath: canvas2d
spends its time per path vertex, so a quarter-million-vertex design costs far
more to draw than to step. Frames drawn mid-gesture or mid-settle are therefore
thinned to every third vertex; every frame that comes to rest — and every
export and thumbnail — is drawn in full.

Undo replays from the start, which with a fluid in the history can take seconds,
so the last few states are kept as snapshots. The undo you actually reach for is
instant; deeper ones fall back to a replay with a progress readout.

### Files

```
index.html        layout and controls
styles.css
js/fluid.js       the velocity field — advection, diffusion, pressure projection
js/marbling.js    geometry — the four tool maps, advection, resampling, rendering
js/gallery.js     local-storage persistence
js/app.js         tools, drag handling, history, the sim loop, presets, export
```
