# Gram-Schmidt Process Steps

An interactive 3×3 teaching tool for the Gram-Schmidt process and QR decomposition.

## Live Demo

https://jason9075.github.io/Gram-Schmidt-Process-Steps/

## What It Shows

- One 3D scene that draws each shadow, the perpendicular drop, the subtraction, and the scaling to length 1
- Every step explained in words, as a formula, and with the actual numbers substituted
- `A = QR` filling in as you go. The input vectors are the **columns** of `A`, so `R = Q^T A` holds as written
- A running record of the work, where any line takes you back to its step
- Four predict-then-check examples, including dependent and nearly parallel vectors
- English and Traditional Chinese, light and dark (follows the system)

Vector 1 is blue, 2 is red and 3 is yellow in the scene, the formulas and the matrices. Use the left and right arrow keys to step.

## Local Development

```bash
direnv allow
just dev
```

Then open:

```text
http://localhost:8080
```

If you prefer entering the shell manually:

```bash
nix develop
just dev
```

## Project Structure

```text
.
├── flake.nix
├── Justfile
├── index.html
└── src/
    ├── main.js       # page state, rendering, controls
    ├── algorithm.js  # Gram-Schmidt and the recorded steps (no DOM)
    ├── scene.js      # Three.js drawing
    ├── copy.js       # all text, English and Chinese
    ├── samples.js    # example matrices
    └── style.css
```
