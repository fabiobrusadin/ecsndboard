# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack
Vite + TypeScript, static output, PWA (user's choice).

## Users
The user's friends, on their own iOS and Android phones, mostly at evenings and in venues with little light, often one-handed.

## Product Purpose
A private soundboard with one big central button. A press plays a random sound (max 30 s) while its live spectrum moves around the button. Sounds have five rarity levels, 1 (common) to 5 (rarest), with different probabilities. The first press after each opening plays a sound chosen in `suoni.yaml`; every later press is random. Each sound that has played is unlocked and joins a list on a second page, where it can be replayed. For fun; no store distribution, no sales.

## Operating Context
Opened from a shared link or a home-screen icon. Works online and, after the first visit, offline.

## Capabilities and Constraints
Press plays, second press stops, one sound at a time. The same sound never comes out twice in a row. Unlocked sounds are stored on each phone. Sounds and all their properties are configured in `suoni.yaml`, with files in `suoni/`.

## Brand Commitments
Name: EC Soundboard. Dark. The button page carries no words. A sound's name and rarity appear only once it is unlocked; locked sounds show only as a count.

## Evidence on Hand
26 real sounds supplied by the user, 1 to 12 s, in `suoni/`.

## Accessibility & Inclusion
Neutral accessible name on the button; new unlocks are announced. Rarity is always written, never colour alone. Reduced motion slows the aura and removes transitions.
