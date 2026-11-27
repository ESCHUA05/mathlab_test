# MathLab

MathLab is an interactive, browser-based engineering mathematics lab with four modules, 14 educational visualizers and three sandboxes. It uses native JavaScript modules, SVG and browser storage. It has no package installation or build step.

## Open it

To preview the site locally, install Node.js 20 or later, open a terminal in this folder and run:

```sh
node serve.mjs
```

Open [http://127.0.0.1:4173](http://127.0.0.1:4173). Set a different port with `node serve.mjs 8080`. Any static host can serve the contents of this repository over HTTP.

## Use it

- Choose a topic from the dashboard or sidebar. Every topic loads a working default.
- Use presets, sliders and numerical inputs to explore a variation. Use the playback and timeline controls where available.
- Drag 2D charts to pan. In the vector experiment, drag a vector endpoint to edit its coordinates. Drag 3D views to orbit.
- Open the educational sections below the graphs for definitions, observations and electrical engineering applications.
- Sandbox parameters and color theme are saved in the current browser. Reset restores the topic's initial example.

## Mathematical conventions

- Matrices multiply column vectors on the left. Matrix animation uses the entrywise interpolation `A(t) = (1−t)I + tA`. The reported determinant is signed, and area or volume uses its magnitude.
- Fourier series spectra show the peak amplitude of each real harmonic. The term count omits zero coefficients. Square and triangle waves contain odd harmonics.
- The continuous transform uses `X(f) = ∫ x(t) exp(−i2πft) dt` with frequency in Hz. Sampled spectra use centered time samples and a two-sided FFT multiplied by the time step. Phase controls and plots use degrees where labeled.
- Fourier transforms of pulses can be analytical. The FFT view measures finite windows. Its resolution is the reciprocal of window duration; the two-sided span stops at Nyquist.
- Continuous convolution uses closed forms for selected pairs. Other pairs use composite midpoint quadrature, with Gaussian tails truncated at eight standard deviations and exponential tails at 28 time constants. The integration panel displays a finite slice and indicates when the selected bounds extend beyond it.
- Discrete sequences are zero outside their indexed supports. The theorem view zero-pads to a power of two at least as large as `Lx + Lh − 1` and compares FFT reconstruction with the direct sum. Its reference test requires an absolute difference of at most `1e−10` for the selected unit-scale inputs.
- Taylor intervals report convergence of the infinite series. The finite polynomial is drawn across the selected window. Riemann sums and definite integrals are signed.

## Extend and verify

- `math.mjs` contains numerical kernels and analytical reference formulas.
- `linear.mjs`, `signals.mjs`, `analysis.mjs` and `sandbox.mjs` define topic controls, presets, explanations and plots.
- `plot.mjs` and `controls.mjs` provide chart, camera, equation and control components. `app.mjs` registers topics and manages navigation, playback and persistence.
- To add a topic, define its title, description, defaults, controls, help and renderer in its module. Register it in the corresponding group in `app.mjs`. Use unique IDs for its plots.
- Run `node test.mjs` for reference calculations, parser checks and topic rendering checks at desktop and mobile widths.

## Boundaries

The eigenvalue controls accept real 2×2 matrices. The 3D views use lightweight orthographic projections. General sandbox functions are sampled, so narrow features and singularities can evade detection. Frequency filtering reconstructs the sampled observation window, including its periodic boundary assumption. The sandbox convolution truncates the constructed input to its selected observation window. Cross-module signal transfer and the optional 3D Fourier and convolution-integrand displays are deferred.
