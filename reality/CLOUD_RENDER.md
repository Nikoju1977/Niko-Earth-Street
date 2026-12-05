# Cloud render pilot — configuration
Worker: `reality/cloud_render_worker.py` (Python 3.9+).
Inputs: an AutoCoder job.json; inputs/<dataset>/transforms.json and calibrated images for Splatfacto, or inputs/<dataset>/scene.blend for Cycles. Use only owned/licensed and trusted inputs.
On a manually verified free session with Python, CUDA-compatible Nerfstudio and/or Blender installed, run:
```sh
python reality/cloud_render_worker.py job.json --inputs ./inputs --outputs ./outputs --dry-run
python reality/cloud_render_worker.py job.json --inputs ./inputs --outputs ./outputs
```
For raw photos, prepare a calibrated dataset using Nerfstudio ns-process-data / COLMAP separately. No internet downloads or cloud submission by this worker. Blender scenes must have appropriate Cycles device, resolution, materials and samples configured; the worker does not force GPU usage or override scene settings. Splatfacto training output is not yet a browser-ready asset; export and validate it before integrating with the frontend. A timed-out job may leave partial files: never publish them.
Oracle VM, Kaggle account, runtime installation and provider billing/quota verification are prerequisites and have not been performed. No GPU runtime is guaranteed. This pilot does not modify the live game or claim a validated visual upgrade.
