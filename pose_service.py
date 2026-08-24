"""MediaPipe Pose Landmarker helpers for image and webcam inference."""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
from time import perf_counter
from typing import Mapping

import cv2
import mediapipe as mp


BaseOptions = mp.tasks.BaseOptions
PoseLandmarker = mp.tasks.vision.PoseLandmarker
PoseLandmarkerOptions = mp.tasks.vision.PoseLandmarkerOptions
RunningMode = mp.tasks.vision.RunningMode


LANDMARK_NAMES = (
    "Nose",
    "Left eye (inner)",
    "Left eye",
    "Left eye (outer)",
    "Right eye (inner)",
    "Right eye",
    "Right eye (outer)",
    "Left ear",
    "Right ear",
    "Mouth (left)",
    "Mouth (right)",
    "Left shoulder",
    "Right shoulder",
    "Left elbow",
    "Right elbow",
    "Left wrist",
    "Right wrist",
    "Left pinky",
    "Right pinky",
    "Left index",
    "Right index",
    "Left thumb",
    "Right thumb",
    "Left hip",
    "Right hip",
    "Left knee",
    "Right knee",
    "Left ankle",
    "Right ankle",
    "Left heel",
    "Right heel",
    "Left foot index",
    "Right foot index",
)

POSE_CONNECTIONS = (
    (0, 1), (1, 2), (2, 3), (3, 7),
    (0, 4), (4, 5), (5, 6), (6, 8),
    (9, 10),
    (11, 12), (11, 23), (12, 24), (23, 24),
    (11, 13), (13, 15), (15, 17), (15, 19), (15, 21), (17, 19),
    (12, 14), (14, 16), (16, 18), (16, 20), (16, 22), (18, 20),
    (23, 25), (25, 27), (27, 29), (27, 31), (29, 31),
    (24, 26), (26, 28), (28, 30), (28, 32), (30, 32),
)

LEFT_LANDMARKS = {1, 2, 3, 7, 11, 13, 15, 17, 19, 21, 23, 25, 27, 29, 31}
RIGHT_LANDMARKS = {4, 5, 6, 8, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32}


@dataclass(frozen=True)
class PoseSettings:
    """Validated options shared by image and webcam detection."""

    num_poses: int = 1
    min_detection_confidence: float = 0.5
    min_presence_confidence: float = 0.5
    min_tracking_confidence: float = 0.5

    @classmethod
    def from_mapping(cls, values: Mapping[str, str]) -> "PoseSettings":
        try:
            num_poses = int(values.get("num_poses", 1))
            detection = float(values.get("min_detection_confidence", 0.5))
            presence = float(values.get("min_presence_confidence", 0.5))
            tracking = float(values.get("min_tracking_confidence", 0.5))
        except (TypeError, ValueError) as exc:
            raise ValueError("Settings must contain valid numbers.") from exc

        if not 1 <= num_poses <= 5:
            raise ValueError("Number of poses must be between 1 and 5.")

        confidence_values = (detection, presence, tracking)
        if any(value < 0.0 or value > 1.0 for value in confidence_values):
            raise ValueError("Confidence values must be between 0.0 and 1.0.")

        return cls(num_poses, detection, presence, tracking)


@dataclass
class PoseDetection:
    frame: object
    pose_count: int
    inference_ms: float


def create_landmarker(model_path: Path, settings: PoseSettings, running_mode: RunningMode):
    """Create a Pose Landmarker configured for the selected running mode."""

    options = PoseLandmarkerOptions(
        base_options=BaseOptions(model_asset_path=str(model_path)),
        running_mode=running_mode,
        num_poses=settings.num_poses,
        min_pose_detection_confidence=settings.min_detection_confidence,
        min_pose_presence_confidence=settings.min_presence_confidence,
        min_tracking_confidence=settings.min_tracking_confidence,
        output_segmentation_masks=False,
    )
    return PoseLandmarker.create_from_options(options)


def detect_image(frame, model_path: Path, settings: PoseSettings) -> PoseDetection:
    """Detect poses in one BGR image and return an annotated copy."""

    rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
    media_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb_frame)

    with create_landmarker(model_path, settings, RunningMode.IMAGE) as landmarker:
        started = perf_counter()
        result = landmarker.detect(media_image)
        inference_ms = (perf_counter() - started) * 1000

    annotated = draw_landmarks(frame.copy(), result)
    pose_count = len(result.pose_landmarks) if result.pose_landmarks else 0
    return PoseDetection(annotated, pose_count, inference_ms)


def detect_video_frame(frame, landmarker, timestamp_ms: int) -> PoseDetection:
    """Detect poses in a webcam frame with an existing VIDEO-mode landmarker."""

    rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
    media_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb_frame)
    started = perf_counter()
    result = landmarker.detect_for_video(media_image, timestamp_ms)
    inference_ms = (perf_counter() - started) * 1000
    annotated = draw_landmarks(frame.copy(), result)
    pose_count = len(result.pose_landmarks) if result.pose_landmarks else 0
    return PoseDetection(annotated, pose_count, inference_ms)


def draw_landmarks(frame, result, min_visibility: float = 0.5):
    """Draw visible pose landmarks and the standard skeleton connections."""

    if not result or not result.pose_landmarks:
        return frame

    height, width = frame.shape[:2]
    for landmarks in result.pose_landmarks:
        points: dict[int, tuple[int, int]] = {}

        for index, landmark in enumerate(landmarks):
            visibility = landmark.visibility if landmark.visibility is not None else 1.0
            presence = landmark.presence if landmark.presence is not None else 1.0
            if visibility < min_visibility or presence < min_visibility:
                continue
            if not (0.0 <= landmark.x <= 1.0 and 0.0 <= landmark.y <= 1.0):
                continue
            points[index] = (int(landmark.x * width), int(landmark.y * height))

        for start, end in POSE_CONNECTIONS:
            if start not in points or end not in points:
                continue
            if start in LEFT_LANDMARKS and end in LEFT_LANDMARKS:
                color = (0, 165, 255)
            elif start in RIGHT_LANDMARKS and end in RIGHT_LANDMARKS:
                color = (255, 200, 0)
            else:
                color = (0, 220, 130)
            cv2.line(frame, points[start], points[end], color, 3, cv2.LINE_AA)

        for index, point in points.items():
            if index in LEFT_LANDMARKS:
                color = (0, 140, 255)
            elif index in RIGHT_LANDMARKS:
                color = (255, 255, 0)
            else:
                color = (0, 255, 120)
            cv2.circle(frame, point, 6, (255, 255, 255), -1, cv2.LINE_AA)
            cv2.circle(frame, point, 4, color, -1, cv2.LINE_AA)

    return frame


def draw_status(frame, pose_count: int, inference_ms: float, fps: float | None = None):
    """Add compact performance information to a webcam frame."""

    width = min(frame.shape[1] - 20, 390)
    cv2.rectangle(frame, (10, 10), (width, 82), (20, 27, 36), -1)
    cv2.putText(
        frame,
        f"Poses: {pose_count}",
        (24, 42),
        cv2.FONT_HERSHEY_SIMPLEX,
        0.72,
        (255, 255, 255),
        2,
        cv2.LINE_AA,
    )
    detail = f"Inference: {inference_ms:.1f} ms"
    if fps is not None:
        detail += f"  |  FPS: {fps:.1f}"
    cv2.putText(
        frame,
        detail,
        (24, 69),
        cv2.FONT_HERSHEY_SIMPLEX,
        0.55,
        (190, 226, 232),
        1,
        cv2.LINE_AA,
    )
    return frame
