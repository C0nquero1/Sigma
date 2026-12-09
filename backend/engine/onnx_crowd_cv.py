import os
import logging
from typing import Optional
import numpy as np

logger = logging.getLogger("StreetAI.OnnxCrowdCV")

_ORT_SESSION = None
_ORT_INPUT_NAME: Optional[str] = None


def is_webcam_cv_enabled() -> bool:
    return os.getenv("ENABLE_WEBCAM_CV", "false").strip().lower() in ("1", "true", "yes", "on")


def get_webcam_max_distance_m() -> float:
    try:
        return float(os.getenv("WEBCAM_MAX_DISTANCE_M", "500"))
    except ValueError:
        return 500.0


def get_webcam_timeout_s() -> float:
    try:
        return float(os.getenv("WEBCAM_CV_TIMEOUT_S", "3.0"))
    except ValueError:
        return 3.0


def _get_session(model_path: str = "yolov8n.onnx"):
    global _ORT_SESSION, _ORT_INPUT_NAME
    if _ORT_SESSION is not None:
        return _ORT_SESSION, _ORT_INPUT_NAME

    import onnxruntime as ort

    if not os.path.exists(model_path):
        raise FileNotFoundError(f"ONNX model missing at '{model_path}'")

    opts = ort.SessionOptions()
    opts.intra_op_num_threads = 2
    opts.inter_op_num_threads = 1
    opts.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_ALL

    _ORT_SESSION = ort.InferenceSession(model_path, sess_options=opts, providers=["CPUExecutionProvider"])
    _ORT_INPUT_NAME = _ORT_SESSION.get_inputs()[0].name
    logger.info(f"🧠 Lightweight ONNX Crowd Vision Armed: {model_path} (CPUExecutionProvider)")
    return _ORT_SESSION, _ORT_INPUT_NAME


def count_persons_in_frame(
    frame_bgr: np.ndarray,
    model_path: str = "yolov8n.onnx",
    conf_thresh: float = 0.35,
    iou_thresh: float = 0.45,
) -> int:
    """Runs YOLOv8n ONNX inference on a BGR OpenCV frame and returns detected person count."""
    import cv2

    if frame_bgr is None or frame_bgr.size == 0:
        return 0

    session, input_name = _get_session(model_path)

    # Preprocess: BGR -> RGB, resize 640x640, normalize [0,1], NCHW float32
    img = cv2.cvtColor(frame_bgr, cv2.COLOR_BGR2RGB)
    img = cv2.resize(img, (640, 640), interpolation=cv2.INTER_LINEAR)
    blob = np.transpose(img.astype(np.float32) / 255.0, (2, 0, 1))[np.newaxis, ...]

    # Inference: YOLOv8 output shape is (1, 84, 8400) -> transpose to (8400, 84)
    outputs = session.run(None, {input_name: blob})
    preds = outputs[0][0].T  # (8400, 84)

    # Index 4 is COCO class 0 ("person")
    person_scores = preds[:, 4]
    keep = person_scores >= conf_thresh
    if not np.any(keep):
        return 0

    filtered = preds[keep]
    scores = person_scores[keep].tolist()

    # Convert [cx, cy, w, h] -> [x_top_left, y_top_left, w, h] for OpenCV NMS
    cx, cy, w, h = filtered[:, 0], filtered[:, 1], filtered[:, 2], filtered[:, 3]
    boxes = np.stack([cx - w / 2.0, cy - h / 2.0, w, h], axis=1).tolist()

    indices = cv2.dnn.NMSBoxes(boxes, scores, conf_thresh, iou_thresh)
    return int(len(indices)) if indices is not None else 0