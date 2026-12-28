---
name: simready-assets
description: "Selectively download NVIDIA SimReady OpenUSD 3D assets (3,285 physics-ready models, 506 GB total) from Hugging Face for Blender, Unreal, or Omniverse. Use when you need a physics-ready USD prop, environment, or vehicle and should fetch only one asset folder instead of the full dataset. Commercial use requires CC-BY-4.0 attribution to NVIDIA."
license: CC-BY-4.0
---

# NVIDIA SimReady Assets Selective Fetcher

3,285 physics-ready OpenUSD 3D models (506 GB total) on Hugging Face. Do **not** download the whole dataset. Pick one asset folder.

Dataset: https://huggingface.co/datasets/nvidia/simready-assets  
License: CC-BY-4.0 (commercial-safe with attribution to NVIDIA; do not vendor the dataset from the AIM hub)

## One-line selective download

```bash
pip install -U huggingface_hub && hf download nvidia/simready-assets --repo-type dataset --include "<asset_folder>/*" --local-dir ./simready
```

Replace `<asset_folder>` with a folder name from the dataset (for example a prop, vehicle, or environment). Open the resulting USD in Blender, Unreal, or Omniverse.

## Attribution

When you use a SimReady asset in a deliverable, credit NVIDIA under CC-BY-4.0. Keep the original license notice with any redistributed USD files.
