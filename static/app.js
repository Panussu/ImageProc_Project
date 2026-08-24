const elements = {
  themeToggle: document.querySelector("#theme-toggle"),
  themeLabel: document.querySelector("#theme-toggle .theme-label"),
  imageTab: document.querySelector("#image-tab"),
  webcamTab: document.querySelector("#webcam-tab"),
  imagePanel: document.querySelector("#image-panel"),
  webcamPanel: document.querySelector("#webcam-panel"),
  imageInput: document.querySelector("#image-input"),
  chooseImage: document.querySelector("#choose-image"),
  replaceImage: document.querySelector("#replace-image"),
  runImage: document.querySelector("#run-image"),
  imageResult: document.querySelector("#image-result"),
  uploadPrompt: document.querySelector("#upload-prompt"),
  dropZone: document.querySelector("#drop-zone"),
  webcamStream: document.querySelector("#webcam-stream"),
  cameraPlaceholder: document.querySelector("#camera-placeholder"),
  startCamera: document.querySelector("#start-camera"),
  stopCamera: document.querySelector("#stop-camera"),
  status: document.querySelector("#status"),
  statusText: document.querySelector("#status-text"),
  metrics: document.querySelector("#metrics"),
  numPoses: document.querySelector("#num-poses"),
  detection: document.querySelector("#detection"),
  presence: document.querySelector("#presence"),
  tracking: document.querySelector("#tracking"),
};

let selectedFile = null;
let previewUrl = null;
let webcamRunning = false;
let settingsRestartTimer = null;

function applyTheme(theme) {
  const isDark = theme === "dark";
  document.documentElement.setAttribute("data-theme", isDark ? "dark" : "default");
  try {
    localStorage.setItem("pose-theme", isDark ? "dark" : "default");
  } catch (e) {}
  if (elements.themeLabel) {
    elements.themeLabel.textContent = isDark ? "Dark" : "Default";
  }
  if (elements.themeToggle) {
    elements.themeToggle.setAttribute("aria-label", isDark ? "Switch to Default theme" : "Switch to Dark theme");
    elements.themeToggle.setAttribute("title", isDark ? "Switch to Default theme" : "Switch to Dark theme");
  }
}

function initTheme() {
  let savedTheme = "default";
  try {
    savedTheme = localStorage.getItem("pose-theme") || "default";
  } catch (e) {}
  applyTheme(savedTheme);

  if (elements.themeToggle) {
    elements.themeToggle.addEventListener("click", () => {
      const currentTheme = document.documentElement.getAttribute("data-theme") || "default";
      const nextTheme = currentTheme === "dark" ? "default" : "dark";
      applyTheme(nextTheme);
    });
  }
}

function setStatus(message, type = "", metrics = "") {
  elements.status.className = `status ${type}`.trim();
  elements.statusText.textContent = message;
  elements.metrics.textContent = metrics;
}

function settingsParams() {
  return new URLSearchParams({
    num_poses: elements.numPoses.value,
    min_detection_confidence: elements.detection.value,
    min_presence_confidence: elements.presence.value,
    min_tracking_confidence: elements.tracking.value,
  });
}

function updateSliderOutputs() {
  document.querySelector("#num-poses-value").value = elements.numPoses.value;
  document.querySelector("#detection-value").value = elements.detection.value;
  document.querySelector("#presence-value").value = elements.presence.value;
  document.querySelector("#tracking-value").value = elements.tracking.value;
}

function selectMode(mode) {
  const showImage = mode === "image";
  elements.imagePanel.hidden = !showImage;
  elements.webcamPanel.hidden = showImage;
  elements.imageTab.classList.toggle("active", showImage);
  elements.webcamTab.classList.toggle("active", !showImage);
  elements.imageTab.setAttribute("aria-selected", String(showImage));
  elements.webcamTab.setAttribute("aria-selected", String(!showImage));
  if (showImage && webcamRunning) stopWebcam();
  setStatus(showImage ? "Choose an image to detect a pose." : "Start the webcam when ready.");
}

function showSelectedImage(file) {
  if (!file || !["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    setStatus("Choose a JPEG, PNG, or WebP image.", "error");
    return;
  }

  if (file.size > 12 * 1024 * 1024) {
    setStatus("The selected image is larger than 12 MB.", "error");
    return;
  }

  selectedFile = file;
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = URL.createObjectURL(file);
  elements.imageResult.src = previewUrl;
  elements.imageResult.hidden = false;
  elements.uploadPrompt.hidden = true;
  elements.runImage.disabled = false;
  elements.replaceImage.hidden = false;
  setStatus("Image ready. Select Detect pose.");
}

async function detectPose() {
  if (!selectedFile) return;

  elements.runImage.disabled = true;
  setStatus("Detecting pose locally...", "loading");

  const data = new FormData();
  data.append("image", selectedFile);
  for (const [key, value] of settingsParams()) data.append(key, value);

  try {
    const response = await fetch("/api/detect", { method: "POST", body: data });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Detection failed.");

    elements.imageResult.src = result.image;
    const message = result.poseCount === 0
      ? "No pose was detected. Try another image or lower the confidence settings."
      : `${result.poseCount} pose${result.poseCount === 1 ? "" : "s"} detected.`;
    setStatus(message, result.poseCount > 0 ? "success" : "", `${result.inferenceMs.toFixed(1)} ms`);
  } catch (error) {
    setStatus(error.message, "error");
  } finally {
    elements.runImage.disabled = false;
  }
}

function startWebcam() {
  webcamRunning = true;
  elements.webcamStream.src = `/video_feed?${settingsParams()}&_=${Date.now()}`;
  elements.webcamStream.hidden = false;
  elements.cameraPlaceholder.hidden = true;
  elements.startCamera.disabled = true;
  elements.stopCamera.disabled = false;
  setStatus("Webcam detection is running locally.", "success");
}

function handleWebcamError() {
  if (!webcamRunning) return;
  webcamRunning = false;
  elements.webcamStream.removeAttribute("src");
  elements.webcamStream.hidden = true;
  elements.cameraPlaceholder.hidden = false;
  elements.startCamera.disabled = false;
  elements.stopCamera.disabled = true;
  setStatus("The webcam could not be opened. Check the camera index and close other apps using it.", "error");
}

function stopWebcam() {
  webcamRunning = false;
  elements.webcamStream.removeAttribute("src");
  elements.webcamStream.hidden = true;
  elements.cameraPlaceholder.hidden = false;
  elements.startCamera.disabled = false;
  elements.stopCamera.disabled = true;
  setStatus("Webcam stopped.");
}

elements.imageTab.addEventListener("click", () => selectMode("image"));
elements.webcamTab.addEventListener("click", () => selectMode("webcam"));
elements.chooseImage.addEventListener("click", () => elements.imageInput.click());
elements.replaceImage.addEventListener("click", () => elements.imageInput.click());
elements.imageInput.addEventListener("change", () => showSelectedImage(elements.imageInput.files[0]));
elements.runImage.addEventListener("click", detectPose);
elements.startCamera.addEventListener("click", startWebcam);
elements.stopCamera.addEventListener("click", stopWebcam);
elements.webcamStream.addEventListener("error", handleWebcamError);

for (const slider of [elements.numPoses, elements.detection, elements.presence, elements.tracking]) {
  slider.addEventListener("input", () => {
    updateSliderOutputs();
    if (webcamRunning) {
      clearTimeout(settingsRestartTimer);
      settingsRestartTimer = setTimeout(startWebcam, 350);
    }
  });
}

for (const eventName of ["dragenter", "dragover"]) {
  elements.dropZone.addEventListener(eventName, (event) => {
    event.preventDefault();
    elements.dropZone.classList.add("dragging");
  });
}

for (const eventName of ["dragleave", "drop"]) {
  elements.dropZone.addEventListener(eventName, (event) => {
    event.preventDefault();
    elements.dropZone.classList.remove("dragging");
  });
}

elements.dropZone.addEventListener("drop", (event) => showSelectedImage(event.dataTransfer.files[0]));
window.addEventListener("beforeunload", () => {
  stopWebcam();
  if (previewUrl) URL.revokeObjectURL(previewUrl);
});

initTheme();
updateSliderOutputs();
