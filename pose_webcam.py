"""
MediaPipe Pose Landmarker - Live Webcam Application
---------------------------------------------------
Implements real-time human pose estimation using MediaPipe Tasks Vision API.
"""

import os
import sys
import time
import urllib.request
import argparse
import cv2
import mediapipe as mp

# MediaPipe Tasks aliases
BaseOptions = mp.tasks.BaseOptions
PoseLandmarker = mp.tasks.vision.PoseLandmarker
PoseLandmarkerOptions = mp.tasks.vision.PoseLandmarkerOptions
PoseLandmarkerResult = mp.tasks.vision.PoseLandmarkerResult
VisionRunningMode = mp.tasks.vision.RunningMode

# Official model URLs
MODEL_URLS = {
    "lite": "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task",
    "full": "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task",
    "heavy": "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_heavy/float16/1/pose_landmarker_heavy.task",
}

# Pose connections (pair of landmark indices)
POSE_CONNECTIONS = [
    # Face
    (0, 1), (1, 2), (2, 3), (3, 7),
    (0, 4), (4, 5), (5, 6), (6, 8),
    (9, 10),
    # Torso
    (11, 12), (11, 23), (12, 24), (23, 24),
    # Left Arm
    (11, 13), (13, 15), (15, 17), (15, 19), (15, 21), (17, 19),
    # Right Arm
    (12, 14), (14, 16), (16, 18), (16, 20), (16, 22), (18, 20),
    # Left Leg
    (23, 25), (25, 27), (27, 29), (27, 31), (29, 31),
    # Right Leg
    (24, 26), (26, 28), (28, 30), (28, 32), (30, 32)
]

# Right-side keypoint indices (for distinct coloring)
RIGHT_LANDMARKS = {4, 5, 6, 8, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32}
# Left-side keypoint indices
LEFT_LANDMARKS = {1, 2, 3, 7, 11, 13, 15, 17, 19, 21, 23, 25, 27, 29, 31}


def ensure_model(model_variant: str = "full", models_dir: str = "models") -> str:
    """Download the requested pose landmarker model task if not present."""
    if model_variant not in MODEL_URLS:
        raise ValueError(f"Unknown model variant: {model_variant}. Choose from {list(MODEL_URLS.keys())}")

    os.makedirs(models_dir, exist_ok=True)
    model_filename = f"pose_landmarker_{model_variant}.task"
    model_path = os.path.join(models_dir, model_filename)

    if not os.path.isfile(model_path):
        url = MODEL_URLS[model_variant]
        print(f"[*] Downloading {model_variant} model from {url}...")
        try:
            urllib.request.urlretrieve(url, model_path)
            print(f"[+] Download complete: {model_path}")
        except Exception as e:
            print(f"[!] Error downloading model: {e}", file=sys.stderr)
            raise

    return os.path.abspath(model_path)


def draw_landmarks(image, detection_result: PoseLandmarkerResult, min_visibility: float = 0.5):
    """Draw pose landmarks and connections on the image frame."""
    if not detection_result or not detection_result.pose_landmarks:
        return image

    h, w, _ = image.shape

    for pose_landmarks in detection_result.pose_landmarks:
        # Convert normalized coordinates to pixel coordinates
        points = {}
        for idx, landmark in enumerate(pose_landmarks):
            # Check visibility / presence score if available
            visibility = getattr(landmark, 'visibility', 1.0) or 1.0
            presence = getattr(landmark, 'presence', 1.0) or 1.0
            if visibility >= min_visibility and presence >= min_visibility:
                px = int(landmark.x * w)
                py = int(landmark.y * h)
                points[idx] = (px, py)

        # Draw skeleton connections
        for start_idx, end_idx in POSE_CONNECTIONS:
            if start_idx in points and end_idx in points:
                pt1 = points[start_idx]
                pt2 = points[end_idx]

                # Color coding: Cyan for right side, Yellow for left side, Green for center/torso
                if start_idx in RIGHT_LANDMARKS and end_idx in RIGHT_LANDMARKS:
                    color = (255, 200, 0)  # Cyan/Sky blue in BGR
                elif start_idx in LEFT_LANDMARKS and end_idx in LEFT_LANDMARKS:
                    color = (0, 165, 255)  # Orange in BGR
                else:
                    color = (0, 255, 127)  # Light Green in BGR

                cv2.line(image, pt1, pt2, color, thickness=2, lineType=cv2.LINE_AA)

        # Draw keypoint dots
        for idx, (px, py) in points.items():
            if idx in RIGHT_LANDMARKS:
                dot_color = (255, 255, 0)  # Cyan
            elif idx in LEFT_LANDMARKS:
                dot_color = (0, 140, 255)  # Orange
            else:
                dot_color = (0, 255, 0)    # Green

            cv2.circle(image, (px, py), 5, (255, 255, 255), thickness=-1, lineType=cv2.LINE_AA)
            cv2.circle(image, (px, py), 4, dot_color, thickness=-1, lineType=cv2.LINE_AA)

    return image


def main():
    parser = argparse.ArgumentParser(description="MediaPipe Pose Landmarker Live Webcam")
    parser.add_argument("--camera", type=int, default=0, help="Camera device index (default: 0)")
    parser.add_argument("--model", type=str, default="full", choices=["lite", "full", "heavy"], help="Model variant")
    parser.add_argument("--min-detection-confidence", type=float, default=0.5, help="Min detection confidence")
    parser.add_argument("--min-tracking-confidence", type=float, default=0.5, help="Min tracking confidence")
    parser.add_argument("--num-poses", type=int, default=1, help="Max number of poses to detect")
    args = parser.parse_args()

    # Step 1: Ensure model exists
    model_path = ensure_model(args.model)

    # Step 2: Initialize PoseLandmarker
    latest_result = None

    def result_callback(result: PoseLandmarkerResult, output_image: mp.Image, timestamp_ms: int):
        nonlocal latest_result
        latest_result = result

    options = PoseLandmarkerOptions(
        base_options=BaseOptions(model_asset_path=model_path),
        running_mode=VisionRunningMode.LIVE_STREAM,
        result_callback=result_callback,
        num_poses=args.num_poses,
        min_pose_detection_confidence=args.min_detection_confidence,
        min_pose_presence_confidence=0.5,
        min_tracking_confidence=args.min_tracking_confidence,
        output_segmentation_masks=False,
    )

    print(f"[*] Initializing PoseLandmarker with {args.model} model...")
    landmarker = PoseLandmarker.create_from_options(options)

    # Step 3: Open Webcam
    print(f"[*] Opening webcam {args.camera}...")
    cap = cv2.VideoCapture(args.camera)
    if not cap.isOpened():
        print(f"[!] Could not open webcam at index {args.camera}.", file=sys.stderr)
        return

    # Frame timing for FPS calculation
    prev_frame_time = 0
    fps = 0.0

    window_name = "MediaPipe Pose Landmarker"
    cv2.namedWindow(window_name, cv2.WINDOW_NORMAL)

    print("\n==========================================")
    print(" Pose Landmarker running!")
    print(" Controls:")
    print("   - Press 'q' or 'ESC' to exit")
    print("   - Press 'f' to toggle fullscreen")
    print("==========================================\n")

    try:
        while cap.isOpened():
            success, frame = cap.read()
            if not success:
                print("[!] Failed to read frame from webcam.")
                break

            # Flip horizontally for natural mirror view
            frame = cv2.flip(frame, 1)

            # Convert BGR frame to RGB for MediaPipe
            rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
            mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb_frame)

            # Send frame to landmarker asynchronously
            timestamp_ms = int(time.time() * 1000)
            landmarker.detect_async(mp_image, timestamp_ms)

            # Calculate FPS
            curr_frame_time = time.time()
            if prev_frame_time > 0:
                fps = 0.9 * fps + 0.1 * (1.0 / (curr_frame_time - prev_frame_time))
            prev_frame_time = curr_frame_time

            # Draw pose landmarks if available
            if latest_result is not None:
                frame = draw_landmarks(frame, latest_result)

            # Draw UI overlay (FPS & Info)
            poses_detected = len(latest_result.pose_landmarks) if (latest_result and latest_result.pose_landmarks) else 0
            status_text = f"Pose Detected ({poses_detected})" if poses_detected > 0 else "Searching for pose..."
            status_color = (0, 255, 0) if poses_detected > 0 else (0, 165, 255)

            # Overlay Background Banner
            cv2.rectangle(frame, (10, 10), (320, 80), (20, 20, 20), -1)
            cv2.rectangle(frame, (10, 10), (320, 80), (80, 80, 80), 1)

            # FPS and Status Text
            cv2.putText(frame, f"FPS: {fps:.1f}", (20, 38), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (255, 255, 255), 2, cv2.LINE_AA)
            cv2.putText(frame, status_text, (20, 68), cv2.FONT_HERSHEY_SIMPLEX, 0.6, status_color, 2, cv2.LINE_AA)

            cv2.imshow(window_name, frame)

            key = cv2.waitKey(1) & 0xFF
            if key in (27, ord('q'), ord('Q')):
                break
            elif key in (ord('f'), ord('F')):
                prop = cv2.getWindowProperty(window_name, cv2.WND_PROP_FULLSCREEN)
                if prop == cv2.WINDOW_FULLSCREEN:
                    cv2.setWindowProperty(window_name, cv2.WND_PROP_FULLSCREEN, cv2.WINDOW_NORMAL)
                else:
                    cv2.setWindowProperty(window_name, cv2.WND_PROP_FULLSCREEN, cv2.WINDOW_FULLSCREEN)

    finally:
        cap.release()
        cv2.destroyAllWindows()
        landmarker.close()
        print("[*] Released resources and exited cleanly.")


if __name__ == "__main__":
    main()
