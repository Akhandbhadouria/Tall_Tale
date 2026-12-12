import os
import cv2
import numpy as np
from PIL import Image

SRCS = [
    'user_uploaded_files/ttl=63d/tool_generated/watermarked_img_8431248190183161697.png',
    'user_uploaded_files/ttl=63d/tool_generated/watermarked_img_3117275127344011406.png',
    'user_uploaded_files/ttl=63d/tool_generated/watermarked_img_11457432652306632388.png',
    'user_uploaded_files/ttl=63d/tool_generated/watermarked_img_17746425207273742941.png',
]

OUT_DIR = 'cinema25d/assets'
os.makedirs(OUT_DIR, exist_ok=True)
TW, TH = 1080, 1920


def remove_watermark(bgr):
    h, w = bgr.shape[:2]
    m = np.zeros((h, w), np.uint8)
    m[int(h * 0.93):int(h * 0.98), int(w * 0.89):int(w * 0.97)] = 255
    return cv2.inpaint(bgr, m, 9, cv2.INPAINT_TELEA)


def texture_fill_inpaint(bgr, mask, patch_src_shift=(0, 0), grain_sigma=4.2):
    h, w = bgr.shape[:2]
    mask = (mask > 127).astype(np.uint8) * 255
    base = cv2.inpaint(bgr, mask, 13, cv2.INPAINT_TELEA)

    dx, dy = patch_src_shift
    if dx != 0 or dy != 0:
        M = np.float32([[1, 0, dx], [0, 1, dy]])
        shifted = cv2.warpAffine(bgr, M, (w, h), borderMode=cv2.BORDER_REFLECT)
        shifted_mask = cv2.warpAffine(mask, M, (w, h), borderMode=cv2.BORDER_CONSTANT, borderValue=255)
        valid = (mask > 0) & (shifted_mask == 0)
        if np.any(valid):
            blur_base = cv2.GaussianBlur(base.astype(np.float32), (0, 0), 26)
            blur_shift = cv2.GaussianBlur(shifted.astype(np.float32), (0, 0), 26)
            high_freq = shifted.astype(np.float32) - blur_shift
            synthesized = np.clip(blur_base + high_freq * 0.92, 0, 255).astype(np.uint8)
            alpha = cv2.GaussianBlur(valid.astype(np.float32), (0, 0), 8)[..., None]
            base = (base.astype(np.float32) * (1 - alpha) + synthesized.astype(np.float32) * alpha).astype(np.uint8)

    rng = np.random.default_rng(42)
    noise = rng.normal(0, grain_sigma, bgr.shape).astype(np.float32)
    m_soft = cv2.GaussianBlur(mask.astype(np.float32) / 255.0, (0, 0), 4)[..., None]
    return np.clip(base.astype(np.float32) + noise * m_soft, 0, 255).astype(np.uint8)


def make_mask_scene1(bgr):
    h, w = bgr.shape[:2]
    hsv = cv2.cvtColor(bgr, cv2.COLOR_BGR2HSV)
    H, S, V = hsv[..., 0], hsv[..., 1], hsv[..., 2]
    mask = np.zeros((h, w), np.uint8)

    roi = np.zeros((h, w), np.uint8)
    cv2.ellipse(roi, (int(w * 0.34), int(h * 0.585)), (int(w * 0.19), int(h * 0.21)), 0, 0, 360, 255, -1)
    # Include both feet explicitly
    cv2.ellipse(roi, (int(w * 0.23), int(h * 0.745)), (int(w * 0.05), int(h * 0.03)), 0, 0, 360, 255, -1)
    cv2.ellipse(roi, (int(w * 0.46), int(h * 0.735)), (int(w * 0.055), int(h * 0.03)), 0, 0, 360, 255, -1)

    pts_gun = np.array([
        [int(w * 0.24), int(h * 0.55)],
        [int(w * 0.67), int(h * 0.49)],
        [int(w * 0.68), int(h * 0.54)],
        [int(w * 0.26), int(h * 0.605)],
    ])
    cv2.fillPoly(roi, [pts_gun], 255)

    is_white = (S < 48) & (V > 165)
    is_red = ((H < 12) | (H > 168)) & (S > 95) & (V > 75)
    is_black = (V < 42)
    hat_roi = np.zeros((h, w), np.uint8)
    cv2.ellipse(hat_roi, (int(w * 0.34), int(h * 0.468)), (int(w * 0.145), int(h * 0.052)), -8, 0, 360, 255, -1)
    gun_roi = np.zeros((h, w), np.uint8)
    cv2.fillPoly(gun_roi, [pts_gun], 255)

    det = ((roi > 0) & (is_white | is_red | is_black)) | ((hat_roi > 0) & (V > 22)) | ((gun_roi > 0) & ((S < 80) | (V < 70)))
    mask[det] = 255
    mask = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (23, 23)))
    mask = cv2.dilate(mask, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15)))
    return mask


def make_mask_scene2(bgr):
    h, w = bgr.shape[:2]
    hsv = cv2.cvtColor(bgr, cv2.COLOR_BGR2HSV)
    H, S, V = hsv[..., 0], hsv[..., 1], hsv[..., 2]
    mask = np.zeros((h, w), np.uint8)

    roi = np.zeros((h, w), np.uint8)
    cv2.ellipse(roi, (int(w * 0.43), int(h * 0.59)), (int(w * 0.24), int(h * 0.27)), 0, 0, 360, 255, -1)
    # Include right foot explicitly
    cv2.ellipse(roi, (int(w * 0.585), int(h * 0.785)), (int(w * 0.07), int(h * 0.03)), 0, 0, 360, 255, -1)

    is_white = (S < 50) & (V > 165)
    is_teal = (H >= 75) & (H <= 112) & (S > 45) & (V > 45)
    is_beanie = (H >= 14) & (H <= 34) & (S > 110) & (V > 120)
    is_black = (V < 38)

    beanie_roi = np.zeros((h, w), np.uint8)
    cv2.ellipse(beanie_roi, (int(w * 0.45), int(h * 0.415)), (int(w * 0.16), int(h * 0.08)), -6, 0, 360, 255, -1)

    det = ((roi > 0) & (is_white | is_teal | is_black)) | ((beanie_roi > 0) & is_beanie)
    mask[det] = 255
    mask = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (23, 23)))
    mask = cv2.dilate(mask, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15)))
    return mask


def make_mask_scene3(bgr):
    h, w = bgr.shape[:2]
    hsv = cv2.cvtColor(bgr, cv2.COLOR_BGR2HSV)
    H, S, V = hsv[..., 0], hsv[..., 1], hsv[..., 2]
    mask = np.zeros((h, w), np.uint8)

    # Full tight polygon covering James + hat + pickaxe + handle + both legs & feet
    body_poly = np.array([
        [int(w * 0.57), int(h * 0.36)],
        [int(w * 0.77), int(h * 0.36)],
        [int(w * 0.855), int(h * 0.53)],
        [int(w * 0.81), int(h * 0.755)],
        [int(w * 0.585), int(h * 0.76)],
        [int(w * 0.54), int(h * 0.54)],
    ])
    roi = np.zeros((h, w), np.uint8)
    cv2.fillPoly(roi, [body_poly], 255)

    is_white = (S < 50) & (V > 155)
    is_red = ((H < 12) | (H > 168)) & (S > 90) & (V > 70)
    is_black = (V < 45)
    is_metal = (S < 60) & (V > 70)

    # Explicit handle + hat polygons
    hat_roi = np.zeros((h, w), np.uint8)
    cv2.ellipse(hat_roi, (int(w * 0.635), int(h * 0.49)), (int(w * 0.115), int(h * 0.052)), -12, 0, 360, 255, -1)
    handle_roi = np.zeros((h, w), np.uint8)
    cv2.line(handle_roi, (int(w * 0.65), int(h * 0.40)), (int(w * 0.84), int(h * 0.53)), 255, 36)

    det = ((roi > 0) & (is_white | is_red | is_black | is_metal)) | (hat_roi > 0) | (handle_roi > 0)
    mask[det] = 255
    mask = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (25, 25)))
    mask = cv2.dilate(mask, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (16, 16)))
    return mask


def make_mask_scene4(bgr):
    h, w = bgr.shape[:2]
    hsv = cv2.cvtColor(bgr, cv2.COLOR_BGR2HSV)
    H, S, V = hsv[..., 0], hsv[..., 1], hsv[..., 2]
    mask = np.zeros((h, w), np.uint8)

    roi = np.zeros((h, w), np.uint8)
    cv2.ellipse(roi, (int(w * 0.455), int(h * 0.555)), (int(w * 0.125), int(h * 0.145)), 0, 0, 360, 255, -1)

    is_white = (S < 42) & (V > 175)
    is_black = (V < 42)
    is_red = ((H < 12) | (H > 168)) & (S > 110)

    det = (roi > 0) & (is_white | is_black | is_red)
    mask[det] = 255
    mask = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (21, 21)))
    mask = cv2.dilate(mask, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (14, 14)))
    return mask


makers = [
    (make_mask_scene1, (-180, -40)),
    (make_mask_scene2, (-140, -50)),
    (make_mask_scene3, (0, -380)),
    (make_mask_scene4, (-95, -135)),
]

previews = []
for idx, (src, (mask_fn, shift)) in enumerate(zip(SRCS, makers), 1):
    im = Image.open(src).convert('RGB').resize((TW, TH), Image.LANCZOS)
    bgr = cv2.cvtColor(np.array(im), cv2.COLOR_RGB2BGR)
    bgr = remove_watermark(bgr)
    mask = mask_fn(bgr)
    clean = texture_fill_inpaint(bgr, mask, patch_src_shift=shift, grain_sigma=4.0)

    out_path = os.path.join(OUT_DIR, f'plate_{idx}.jpg')
    cv2.imwrite(out_path, clean, [cv2.IMWRITE_JPEG_QUALITY, 94])
    previews.append(cv2.resize(clean, (360, 640), interpolation=cv2.INTER_AREA))
    print(f'Saved {out_path}')

strip = np.hstack(previews)
cv2.imwrite('cinema25d/plates_check.jpg', strip, [cv2.IMWRITE_JPEG_QUALITY, 90])
print('Saved cinema25d/plates_check.jpg')
