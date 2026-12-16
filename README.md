# ComfyUI Camera Angle Prompt

A ComfyUI custom node that turns a camera angle (rotate / vertical / zoom) into prompt text for different kinds of models, with a simple 3D orbit view.

The view is drawn on a plain 2D canvas (no WebGL or Three.js).

## Install

```bash
cd ComfyUI/custom_nodes
git clone https://github.com/aiRabbit0/ComfyUI-CameraAnglePrompt.git
```

Restart ComfyUI and refresh the browser (Ctrl+F5). The node is `Camera Angle Prompt (multi-model + 3D view)`, category `prompt/camera`.

## Controls

- **rotate** (0-359): 0 front, 90 right side, 180 back, 270 left side.
- **vertical** (-90 to 90): positive = camera above, negative = camera below.
- **zoom** (0-10): 0 far (wide), 10 close-up.
- **style**: output format (see below).
- **extra_tags**: text appended to the result.

In the 3D view, drag the colored points (orange = rotate, blue = vertical, white = zoom). Dragging the background orbits the camera and the mouse wheel changes zoom.

## Styles

| style | for | example |
|---|---|---|
| `tags` | Danbooru-tag models (Anima, Illustrious, NoobAI) | `three-quarter view, from below, cowboy shot` |
| `natural` | natural-language models (Flux, Qwen, SDXL, Z-Image) | `front-left quarter view, low angle shot looking up at the subject, medium shot` |
| `qwen_multiangle_lora` | the `<sks>` format of the Qwen-Image-Edit-2511 Multiple-Angles LoRA | `<sks> front-left quarter view low-angle shot medium shot` |
| `numeric` | custom LoRAs or models | `camera azimuth 325 degrees, elevation -23 degrees, distance 4 of 10` |

The `angle_prompt` output is a STRING: connect it to your text encode / prompt concatenation.

## Notes

- The thresholds that map angles to tags are in `__init__.py` and are easy to edit.
- `tags` and `natural` do not distinguish camera left from camera right.
