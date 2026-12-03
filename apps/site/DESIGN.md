# Demo page design

Direction comes from the Satisfies Labs brand kit (`satisfies-labs-brand-kit`,
direction "Contrat"): a type that frames (two brackets), a value at the center
(the lemon square), as in `value satisfies Type`.

## Job of the page

Show each `effect-kinetic` behavior working, next to the definition that
produces it, so a developer can judge the library in under a minute and copy
the code. It is a workbench, not a landing page: no hero pitch, no feature
grid, no testimonials.

## Palette

From `04-couleurs/palette.css`. Light theme: the page is read as documentation.

| Token | Hex       | Role                                                                    |
| :---- | :-------- | :---------------------------------------------------------------------- |
| chalk | `#F5F5F0` | page background                                                         |
| ink   | `#0A0A0A` | text, frames, primary controls                                          |
| lemon | `#C6FF5A` | the one accent: the element that is animating, the "value" in the frame |
| gray  | `#77776F` | secondary text on chalk                                                 |
| olive | `#3C4A1E` | text on lemon                                                           |

Lemon marks only the thing in motion. Never on text, never as a glow.

## Type

- Funnel Display 600, tracking -0.035em: page title and section names.
- Funnel Sans 400, tracking -0.015em: body.
- Martian Mono 400: the code beside each demo and the live report log. Code is
  content here, not decoration.

## Layout

Each behavior is one "frame": a bracketed stage on the left where the element
moves, the definition on the right. The brackets are the logo's corner cut at
45 degrees, drawn as the stage border; they frame the moving value exactly as
the symbol frames its square. Frames stack in one column; sections differ in
stage height and in what the stage holds (a list, a dialog, a draggable).

```
 satisfies labs / effect-kinetic           [Reduced motion: off]
 ------------------------------------------------------------------
 Toast                                     defineMotion("Toast", {
 ┌─            ─┐                            initial: ...
 │   [ toast ]  │  Show  Dismiss             animate: ...
 └─            ─┘                            exit: ...
                                          })
 report: Exited
```

## Dials

ENERGY 2 / RHYTHM 2 / MOTION 3. Motion is the subject of the page, so every
frame moves, but only when the visitor acts, plus one scroll reveal and one
scroll link that demonstrate those two features. No loops, no entrance
choreography for the page itself.

## Radii, shadow, glass

Corners are cut at 45 degrees (brand construction), not rounded. No shadows
except the dialog, which sits above the page. No glass.
