"""Local Flask web application for MediaPipe Pose Landmarker."""

from __future__ import annotations

import base64
import os
import threading
import time
import webbrowser
from pathlib import Path

import cv2
import numpy as np
from flask import Flask, Response, jsonify, render_template, request, stream_with_context

from pose_service import (
    LANDMARK_NAMES,
    PoseSettings,
    RunningMode,
    create_landmarker,
    detect_image,
    detect_video_frame,
    draw_status,
)


PROJECT_ROOT = Path(__file__).resolve().parent
MODEL_PATH = PROJECT_ROOT / "models" / "pose_landmarker_full.task"
CAMERA_INDEX = int(os.environ.get("POSE_CAMERA_INDEX", "0"))
ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 12 * 1024 * 1024


@app.get("/")
def index():
    return render_template("index.html", landmarks=enumerate(LANDMARK_NAMES))


@app.get("/api/health")
def health():
    return jsonify({"ok": MODEL_PATH.is_file(), "model": MODEL_PATH.name})


@app.post("/api/detect")
def detect_uploaded_image():
    upload = request.files.get("image")
    if upload is None or not upload.filename:
        return jsonify({"error": "Choose an image before running detection."}), 400

    extension = Path(upload.filename).suffix.lower()
    if extension not in ALLOWED_EXTENSIONS:
        return jsonify({"error": "Supported formats are JPEG, PNG, and WebP."}), 415

    try:
        settings = PoseSettings.from_mapping(request.form)
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400

    image_bytes = upload.read()
    frame = cv2.imdecode(np.frombuffer(image_bytes, dtype=np.uint8), cv2.IMREAD_COLOR)
    if frame is None:
        return jsonify({"error": "The uploaded file is not a readable image."}), 400

    try:
        detection = detect_image(frame, MODEL_PATH, settings)
    except Exception as exc:
        app.logger.exception("Pose detection failed")
        return jsonify({"error": f"Pose detection failed: {exc}"}), 500

    encoded, output = cv2.imencode(".jpg", detection.frame, [cv2.IMWRITE_JPEG_QUALITY, 92])
    if not encoded:
        return jsonify({"error": "The result image could not be encoded."}), 500

    result_image = base64.b64encode(output.tobytes()).decode("ascii")
    return jsonify(
        {
            "image": f"data:image/jpeg;base64,{result_image}",
            "poseCount": detection.pose_count,
            "inferenceMs": round(detection.inference_ms, 2),
        }
    )


@app.get("/video_feed")
def video_feed():
    try:
        settings = PoseSettings.from_mapping(request.args)
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400

    camera = cv2.VideoCapture(CAMERA_INDEX)
    if not camera.isOpened():
        camera.release()
        return jsonify({"error": f"Could not open webcam index {CAMERA_INDEX}."}), 503

    return Response(
        stream_with_context(generate_webcam_frames(settings, camera)),
        mimetype="multipart/x-mixed-replace; boundary=frame",
        headers={"Cache-Control": "no-store"},
    )


def generate_webcam_frames(settings: PoseSettings, camera):
    camera.set(cv2.CAP_PROP_FRAME_WIDTH, 1280)
    camera.set(cv2.CAP_PROP_FRAME_HEIGHT, 720)
    previous_frame_time = None
    smoothed_fps = 0.0

    try:
        with create_landmarker(MODEL_PATH, settings, RunningMode.VIDEO) as landmarker:
            while camera.isOpened():
                success, frame = camera.read()
                if not success:
                    break

                frame = cv2.flip(frame, 1)
                now = time.perf_counter()
                timestamp_ms = int(now * 1000)
                detection = detect_video_frame(frame, landmarker, timestamp_ms)

                if previous_frame_time is not None and now > previous_frame_time:
                    instant_fps = 1.0 / (now - previous_frame_time)
                    smoothed_fps = instant_fps if smoothed_fps == 0.0 else 0.9 * smoothed_fps + 0.1 * instant_fps
                previous_frame_time = now

                draw_status(detection.frame, detection.pose_count, detection.inference_ms, smoothed_fps)
                encoded, output = cv2.imencode(".jpg", detection.frame, [cv2.IMWRITE_JPEG_QUALITY, 85])
                if not encoded:
                    continue

                yield b"--frame\r\nContent-Type: image/jpeg\r\n\r\n" + output.tobytes() + b"\r\n"
    except GeneratorExit:
        pass
    finally:
        camera.release()


@app.errorhandler(413)
def file_too_large(_error):
    return jsonify({"error": "The image is larger than the 12 MB limit."}), 413


if __name__ == "__main__":
    if not MODEL_PATH.is_file():
        raise FileNotFoundError(f"Pose Landmarker model not found: {MODEL_PATH}")

    host = "127.0.0.1"
    port = 5000
    threading.Timer(1.0, lambda: webbrowser.open(f"http://{host}:{port}")).start()
    app.run(host=host, port=port, debug=False, threaded=True)
