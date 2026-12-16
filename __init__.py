"""Camera Angle Prompt: nodo de angulo de camara para cualquier modelo, con visor 3D simple.

Instalacion: copiar la carpeta camera_angle_prompt a ComfyUI/custom_nodes/ y reiniciar.
Si instalaste antes anima_camera_angle.py, borralo: este paquete lo reemplaza.
"""

STYLES = ["tags", "natural", "qwen_multiangle_lora", "numeric"]

# Sectores de 45 grados. 0 = frente, 90 = lado derecho, 180 = espalda, 270 = lado izquierdo.
SECTORS = [
    "front view",
    "front-right quarter view",
    "right side view",
    "back-right quarter view",
    "back view",
    "back-left quarter view",
    "left side view",
    "front-left quarter view",
]


def _sector(rotate):
    return SECTORS[int(round((int(rotate) % 360) / 45.0)) % 8]


def _tags(rotate, vertical, zoom):
    r = int(rotate) % 360
    d = min(r, 360 - r)  # distancia angular al frente
    if d <= 20:
        h = "facing viewer"
    elif d <= 70:
        h = "three-quarter view"
    elif d <= 110:
        h = "from side, profile"
    elif d <= 160:
        h = "from behind, three-quarter view"
    else:
        h = "from behind, facing away"

    if vertical >= 60:
        v = "from above, overhead view, foreshortening"
    elif vertical >= 20:
        v = "from above"
    elif vertical > -20:
        v = ""
    elif vertical > -60:
        v = "from below"
    else:
        v = "from below, worm's-eye view, foreshortening"

    if zoom >= 8:
        z = "close-up, portrait"
    elif zoom >= 6:
        z = "portrait, upper body"
    elif zoom >= 4:
        z = "cowboy shot"
    elif zoom >= 2:
        z = "full body"
    else:
        z = "full body, wide shot, from a distance"
    return [h, v, z]


def _natural(rotate, vertical, zoom):
    h = _sector(rotate)
    if vertical >= 60:
        v = "extreme high angle, top-down bird's-eye view"
    elif vertical >= 20:
        v = "high angle shot looking down at the subject"
    elif vertical > -20:
        v = "eye-level shot"
    elif vertical > -60:
        v = "low angle shot looking up at the subject"
    else:
        v = "extreme low angle, worm's-eye view"

    if zoom >= 8:
        z = "close-up"
    elif zoom >= 6:
        z = "medium close-up"
    elif zoom >= 4:
        z = "medium shot"
    elif zoom >= 2:
        z = "full shot"
    else:
        z = "wide long shot"
    return [h, v, z]


def _qwen_lora(rotate, vertical, zoom):
    # Formato publicado del LoRA fal/Qwen-Image-Edit-2511-Multiple-Angles: <sks> azimut elevacion distancia
    h = _sector(rotate)
    if vertical < -15:
        v = "low-angle shot"
    elif vertical < 15:
        v = "eye-level shot"
    elif vertical < 45:
        v = "elevated shot"
    else:
        v = "high-angle shot"
    if zoom >= 6.7:
        z = "close-up"
    elif zoom >= 3.3:
        z = "medium shot"
    else:
        z = "wide shot"
    return [h, v, z]


def build_prompt(rotate, vertical, zoom, style="tags", extra=""):
    extra = (extra or "").strip()
    if style == "qwen_multiangle_lora":
        text = "<sks> " + " ".join(_qwen_lora(rotate, vertical, zoom))
        return (text + " " + extra).strip()
    if style == "numeric":
        parts = [
            f"camera azimuth {int(rotate) % 360} degrees",
            f"elevation {int(vertical)} degrees",
            f"distance {float(zoom):g} of 10",
        ]
    elif style == "natural":
        parts = _natural(rotate, vertical, zoom)
    else:
        parts = _tags(rotate, vertical, zoom)
    parts.append(extra)
    return ", ".join(p for p in parts if p)


class CameraAnglePrompt:
    CATEGORY = "prompt/camera"
    FUNCTION = "run"
    RETURN_TYPES = ("STRING",)
    RETURN_NAMES = ("angle_prompt",)

    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {
                "rotate": ("INT", {"default": 0, "min": 0, "max": 359, "step": 1, "display": "slider",
                                   "tooltip": "0 frente, 90 lado derecho, 180 espalda, 270 lado izquierdo"}),
                "vertical": ("INT", {"default": 0, "min": -90, "max": 90, "step": 1, "display": "slider",
                                     "tooltip": "+ camara arriba, - camara abajo"}),
                "zoom": ("FLOAT", {"default": 4.0, "min": 0.0, "max": 10.0, "step": 0.5, "display": "slider",
                                   "tooltip": "0 lejos (wide), 10 muy cerca (close-up)"}),
                "style": (STYLES, {"default": "tags",
                                   "tooltip": "tags: Danbooru (Anima/Illustrious/NoobAI). natural: frases (Flux/Qwen/SDXL/Z-Image). "
                                              "qwen_multiangle_lora: formato <sks> del LoRA de Qwen-Image-Edit. numeric: grados."}),
                "extra_tags": ("STRING", {"default": "", "multiline": False}),
            }
        }

    def run(self, rotate, vertical, zoom, style, extra_tags):
        return (build_prompt(rotate, vertical, zoom, style, extra_tags),)


NODE_CLASS_MAPPINGS = {"CameraAnglePrompt": CameraAnglePrompt}
NODE_DISPLAY_NAME_MAPPINGS = {"CameraAnglePrompt": "Camera Angle Prompt (multi-model + 3D view)"}
WEB_DIRECTORY = "./web"
__all__ = ["NODE_CLASS_MAPPINGS", "NODE_DISPLAY_NAME_MAPPINGS", "WEB_DIRECTORY"]
