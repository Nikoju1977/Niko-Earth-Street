# NIKO quality benchmark

Compare baseline `1b12e7f913330f71cc3627d40171293679a7179a` with each candidate SHA. Record runner, browser, GPU, viewport, dataset, date and exact SHA. Never treat missing measurements as passes.

| Domain | Measurement | Acceptance |
|---|---|---|
| Rendering | Same camera, time, assets and screenshots; blinded reference-photo review | >=9/10 human rubric, no shader errors |
| Performance | Three 30-second samples per scene, median FPS and p95 frame time | >=60 FPS target desktop, >=30 target mobile; no >10% regression on same hardware |
| Roads | Fixed route fixtures, gaps, finite vertices, intersections | No invalid geometry or new discontinuities |
| Characters and cars | Same camera and animation sequence, reference review | >=9/10 rubric, no rig or collision regressions |
| Scanner | Known-size physical targets, repeated captures, median and p95 metric error | Report measured error; no unverified centimeter claims |
| Audio | Fixed input, peak and dropout counts | No clipping or new dropouts |
| Stability | 50 independent sessions with fixed mode transitions | Zero crashes observed; report all failures |
| Deployment | HTTPS, deployed version.txt, smoke tests on production | Exact released SHA and passing checks |

Existing candidate integration and specialist workflows provide functional evidence, not physical-device performance or photorealism certification. Preserve JSON measurements and screenshots per SHA. Missing physical devices or reference imagery must be marked unmeasured. Do not assign aggregate scores from test counts. Use only licensed reference imagery. No private scan uploads.
