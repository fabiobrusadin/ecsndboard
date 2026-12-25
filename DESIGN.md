---
name: EC Soundboard
colors:
  bg: "#15131c"
  surface: "#24222d"
  surface-hi: "#302e3b"
  ink: "#f5f3f9"
  muted: "#bbb8c7"
typography:
  title: { fontFamily: "Figtree Variable", fontSize: 30px, fontWeight: 700, lineHeight: 1.1, letterSpacing: -0.02em }
  name: { fontFamily: "Figtree Variable", fontSize: 18px, fontWeight: 600, lineHeight: 1.25 }
  body: { fontFamily: "Figtree Variable", fontSize: 17px, fontWeight: 500, lineHeight: 1.45 }
  label: { fontFamily: "Figtree Variable", fontSize: 15px, fontWeight: 500 }
rounded: { row: 18px, tab: 20px, button: 50% }
---

# EC Soundboard: design

Direction chosen by the user: "Essenziale". Scene: evenings, low light, one hand.

## Overview
One solid disc centred on a dark ground, a ring of bars around it. Everything else stays quiet.

## Colors
Neutrals live in `src/style.css`. Rarity colours live in `suoni.yaml` (levels 1 to 5: green, blue, violet, amber, coral) and tint the disc, the ring and the list rows. Before the first sound the disc is coral.

## The button
- Idle: solid disc, ring at rest as dots. Playing: takes the rarity colour, shows a stop square. Loading (no sound ready yet): disabled, dimmed, with a turning arc; waits under 150 ms show nothing. Error: dark disc with a retry glyph.
- Ring: 72 bars, mirrored left and right, lows at the bottom and highs at the top, about 110 Hz to 7 kHz.

## Unlocked list
Newest first. Row: round play glyph, name, rarity in words. While playing the row fills with the elapsed time. Below: how many are missing, then the offline note.

## Navigation
Two tabs at the bottom, icon only plus the unlocked count.

## Don'ts
No words on the button page. No glow, gradients or gambling tropes. Never reveal a locked sound.
