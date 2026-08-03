# Marbling Tank

A water marbling simulator in the browser. Drop ink onto the bath, pull rakes
and needles through it, and save the sheets you like.

Open `index.html` — no build step, no dependencies, no server required.

![A nonpareil pattern made in the simulator](docs/nonpareil.jpg)

## Tools

| Tool | Shortcut | How it behaves |
| --- | --- | --- |
| **Drop** | `D` | Click to float a disc of colour; drag out from the centre to size it by hand. Each drop pushes everything already on the bath outward. |
| **Rake** | `R` | Drag to pull a comb through. The drag's direction and length are the direction and length of the pull. Tick *Single tine* for one needle instead of a full comb. |
| **Wavy** | `W` | The same comb, with each tine following a sine path instead of a straight one. |
| **Needle** | `S` | Freehand. The bath is dragged along with the point, and the mark depends on the path you took. |
| **Vortex** | `V` | Press where you want the centre, then circle the pointer around it. Keep going round to wind it tighter. |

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

**Save to gallery** keeps designs in browser local storage (most recent 40).
**Download design** writes a `.marbling.json` you can keep or share, and
**Open design…** reads one back.

## How it works

The bath isn't a pixel buffer and there's no fluid solver. It's a stack of
closed polygonal curves, newest on top, and every tool is a closed-form
displacement applied to each vertex. That's why the colours stay perfectly crisp
no matter how many times you comb them — real marbling ink doesn't diffuse
either, it just gets stretched. The formulas follow Lu, Jaffer et al.,
*Mathematical Marbling*:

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

Stretching pulls vertices apart, so after every operation each curve is
resampled: over-long edges are split, bunched-up vertices are dropped, and
curves dragged off the tank are discarded. Past a point budget the target edge
length relaxes so a heavily worked design degrades in detail rather than
grinding to a halt.

### Files

```
index.html        layout and controls
styles.css
js/marbling.js    the simulation — geometry, the four operators, resampling, rendering
js/gallery.js     local-storage persistence
js/app.js         tools, drag handling, history, presets, export
```
