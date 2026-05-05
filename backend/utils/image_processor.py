"""
Image Preprocessing Utilities
==============================
OpenCV-based helpers for cleaning and preparing
uploaded images before they are passed to the CNN.
"""

# OpenCV is optional – fall back to Pillow-only processing if absent
try:
    import cv2  # type: ignore
    import numpy as np
    CV2_AVAILABLE = True
except ImportError:
    import numpy as np
    CV2_AVAILABLE = False

from PIL import Image
import io
import base64


def bytes_to_pil(image_bytes: bytes) -> Image.Image:
    """Convert raw bytes (from a file upload) to a PIL Image."""
    return Image.open(io.BytesIO(image_bytes)).convert("RGB")


def pil_to_cv2(pil_image: Image.Image):
    """Convert PIL Image → OpenCV BGR array (requires OpenCV)."""
    return cv2.cvtColor(np.array(pil_image), cv2.COLOR_RGB2BGR)


def cv2_to_pil(cv2_image) -> Image.Image:
    """Convert OpenCV BGR array → PIL Image (requires OpenCV)."""
    return Image.fromarray(cv2.cvtColor(cv2_image, cv2.COLOR_BGR2RGB))


def enhance_image(pil_image: Image.Image) -> Image.Image:
    """
    Apply preprocessing:
    - If OpenCV available: Gaussian blur + CLAHE contrast enhancement
    - Otherwise: Pillow-based sharpness + auto-contrast fallback
    """
    if not CV2_AVAILABLE:
        # Lightweight Pillow fallback
        from PIL import ImageOps, ImageEnhance
        img = ImageOps.autocontrast(pil_image, cutoff=1)
        img = ImageEnhance.Sharpness(img).enhance(1.2)
        return img

    cv_img = pil_to_cv2(pil_image)

    # Step 1 – mild Gaussian blur to reduce noise
    blurred = cv2.GaussianBlur(cv_img, (3, 3), 0)

    # Step 2 – CLAHE on LAB lightness channel for better contrast
    lab = cv2.cvtColor(blurred, cv2.COLOR_BGR2LAB)
    l_channel, a_channel, b_channel = cv2.split(lab)
    clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
    l_enhanced = clahe.apply(l_channel)
    enhanced_lab = cv2.merge([l_enhanced, a_channel, b_channel])
    enhanced_bgr = cv2.cvtColor(enhanced_lab, cv2.COLOR_LAB2BGR)

    return cv2_to_pil(enhanced_bgr)


def validate_image(image_bytes: bytes) -> tuple[bool, str]:
    """
    Validate that the uploaded file is a readable image.
    Returns (is_valid, error_message).
    """
    try:
        img = Image.open(io.BytesIO(image_bytes))
        img.verify()   # raises if corrupt
        return True, ""
    except Exception as e:
        return False, f"Invalid image file: {str(e)}"


def image_to_base64(pil_image: Image.Image) -> str:
    """Encode a PIL image as a base64 JPEG string (for JSON responses)."""
    buffer = io.BytesIO()
    pil_image.save(buffer, format="JPEG", quality=80)
    return base64.b64encode(buffer.getvalue()).decode("utf-8")
