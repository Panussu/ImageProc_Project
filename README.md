# Pose Landmarker Web App

A local Flask web application that detects 33 MediaPipe body landmarks in uploaded images or a live webcam stream. The Full Pose Landmarker model and all inference run on your computer.

## Features

- Upload JPEG, PNG, or WebP images.
- Run real-time webcam pose detection.
- Detect up to five people.
- Adjust detection, presence, and tracking confidence.
- View color-coded landmarks, skeleton connections, pose count, FPS, and inference time.
- Keep uploaded images in memory without saving them to disk.

## Local setup on Windows

Install Python 3.9-3.12. MediaPipe does not currently provide a Windows package for Python 3.13. Then open PowerShell in this project folder and run:

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
python app.py
```

Then open [http://127.0.0.1:5000](http://127.0.0.1:5000).

To use another webcam, set its index before starting the server:

```powershell
$env:POSE_CAMERA_INDEX = "1"
python app.py
```

Press `Ctrl+C` in PowerShell to stop the server.

## Project structure

```text
app.py                         Flask routes and webcam streaming
pose_service.py                MediaPipe detection and landmark drawing
models/pose_landmarker_full.task
templates/index.html
static/app.js
static/styles.css
requirements.txt
```

## Notes

- The model detects 33 landmarks indexed from `0` through `32`.
- The server binds only to `127.0.0.1`, so it is intended for local use.
- Webcam access is handled by OpenCV on the same computer running Flask.
