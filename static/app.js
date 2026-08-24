const elements = {
  themeToggle: document.querySelector("#theme-toggle"),
  themeLabel: document.querySelector("#theme-toggle .theme-label"),
  langToggle: document.querySelector("#lang-toggle"),
  langLabel: document.querySelector("#lang-toggle .lang-label"),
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
let currentLang = "th";

const translations = {
  en: {
    local_pill: "Running locally",
    model_eyebrow: "Model",
    model_desc: "Detect up to 33 body landmarks for each pose.",
    settings_eyebrow: "Settings",
    num_poses: "Number of poses",
    detection_conf: "Detection confidence",
    presence_conf: "Presence confidence",
    tracking_conf: "Tracking confidence",
    legend_left: "Left side",
    legend_right: "Right side",
    legend_center: "Center",
    demo_eyebrow: "Computer vision demo",
    main_title: "Human pose detection",
    tab_image: "Image",
    tab_webcam: "Webcam",
    upload_title: "Upload a person image",
    upload_desc: "JPEG, PNG, or WebP up to 12 MB",
    btn_choose_image: "Choose image",
    btn_detect_pose: "Detect pose",
    btn_replace_image: "Upload new image",
    webcam_off_title: "Webcam is off",
    webcam_off_desc: "Start the camera to detect poses in real time.",
    btn_start_camera: "Start webcam",
    btn_stop_camera: "Stop webcam",
    landmark_summary: "33 detected landmark indices",

    status_idle_image: "Ready. Choose an image or open the webcam.",
    status_idle_webcam: "Start the webcam when ready.",
    status_image_ready: "Image ready. Select Detect pose.",
    status_detecting: "Detecting pose locally...",
    status_no_pose: "No pose was detected. Try another image or lower the confidence settings.",
    status_poses_found: (count) => `${count} pose${count === 1 ? "" : "s"} detected.`,
    status_webcam_running: "Webcam detection is running locally.",
    status_webcam_stopped: "Webcam stopped.",
    status_webcam_error: "The webcam could not be opened. Check the camera index and close other apps using it.",
    status_invalid_file: "Choose a JPEG, PNG, or WebP image.",
    status_file_too_large: "The selected image is larger than 12 MB.",

    landmarks: [
      "Nose", "Left eye (inner)", "Left eye", "Left eye (outer)",
      "Right eye (inner)", "Right eye", "Right eye (outer)",
      "Left ear", "Right ear", "Mouth (left)", "Mouth (right)",
      "Left shoulder", "Right shoulder", "Left elbow", "Right elbow",
      "Left wrist", "Right wrist", "Left pinky", "Right pinky",
      "Left index", "Right index", "Left thumb", "Right thumb",
      "Left hip", "Right hip", "Left knee", "Right knee",
      "Left ankle", "Right ankle", "Left heel", "Right heel",
      "Left foot index", "Right foot index"
    ]
  },
  th: {
    local_pill: "ทำงานแบบโลคอล",
    model_eyebrow: "โมเดล",
    model_desc: "ตรวจจับจุดสำคัญของร่างกายสูงสุด 33 จุดต่อหนึ่งโพส",
    settings_eyebrow: "การตั้งค่า",
    num_poses: "จำนวนโพสที่ตรวจจับ",
    detection_conf: "ความเชื่อมั่นการตรวจจับ",
    presence_conf: "ความเชื่อมั่นการปรากฏ",
    tracking_conf: "ความเชื่อมั่นการติดตาม",
    legend_left: "ฝั่งซ้าย",
    legend_right: "ฝั่งขวา",
    legend_center: "ตรงกลาง",
    demo_eyebrow: "การสาธิตคอมพิวเตอร์วิชัน",
    main_title: "การตรวจจับท่าทางมนุษย์",
    tab_image: "รูปภาพ",
    tab_webcam: "เว็บแคม",
    upload_title: "อัปโหลดรูปภาพบุคคล",
    upload_desc: "JPEG, PNG หรือ WebP ขนาดไม่เกิน 12 MB",
    btn_choose_image: "เลือกรูปภาพ",
    btn_detect_pose: "ตรวจจับท่าทาง",
    btn_replace_image: "อัปโหลดรูปใหม่",
    webcam_off_title: "เว็บแคมปิดอยู่",
    webcam_off_desc: "เปิดกล้องเพื่อตรวจจับท่าทางแบบเรียลไทม์",
    btn_start_camera: "เปิดเว็บแคม",
    btn_stop_camera: "ปิดเว็บแคม",
    landmark_summary: "ดัชนีจุดแลนด์มาร์กทั้ง 33 จุด",

    status_idle_image: "พร้อมใช้งาน เลือกรูปภาพหรือเปิดเว็บแคม",
    status_idle_webcam: "เปิดกล้องเมื่อพร้อมใช้งาน",
    status_image_ready: "รูปภาพพร้อมแล้ว กดปุ่มตรวจจับท่าทาง",
    status_detecting: "กำลังตรวจจับท่าทาง...",
    status_no_pose: "ไม่พบท่าทาง ลองใช้รูปอื่นหรือลดค่าความเชื่อมั่น",
    status_poses_found: (count) => `ตรวจพบ ${count} ท่าทาง`,
    status_webcam_running: "การตรวจจับด้วยเว็บแคมกำลังทำงาน",
    status_webcam_stopped: "ปิดเว็บแคมแล้ว",
    status_webcam_error: "ไม่สามารถเปิดเว็บแคมได้ ตรวจสอบดัชนีกล้องหรือปิดแอปอื่นที่ใช้กล้องอยู่",
    status_invalid_file: "กรุณาเลือกไฟล์รูปภาพ JPEG, PNG หรือ WebP",
    status_file_too_large: "ไฟล์รูปภาพมีขนาดใหญ่เกิน 12 MB",

    landmarks: [
      "จมูก", "ตาซ้าย (ด้านใน)", "ตาซ้าย", "ตาซ้าย (ด้านนอก)",
      "ตาขวา (ด้านใน)", "ตาขวา", "ตาขวา (ด้านนอก)",
      "หูซ้าย", "หูขวา", "มุมปากซ้าย", "มุมปากขวา",
      "ไหล่ซ้าย", "ไหล่ขวา", "ข้อศอกซ้าย", "ข้อศอกขวา",
      "ข้อมือซ้าย", "ข้อมือขวา", "นิ้วก้อยซ้าย", "นิ้วก้อยขวา",
      "นิ้วชี้ซ้าย", "นิ้วชี้ขวา", "นิ้วหัวแม่มือซ้าย", "นิ้วหัวแม่มือขวา",
      "สะโพกซ้าย", "สะโพกขวา", "หัวเข่าซ้าย", "หัวเข่าขวา",
      "ข้อเท้าซ้าย", "ข้อเท้าขวา", "ส้นเท้าซ้าย", "ส้นเท้าขวา",
      "ปลายเท้าซ้าย", "ปลายเท้าขวา"
    ]
  }
};

let lastStatusState = { key: "status_idle_image", type: "", metrics: "", args: null, rawMessage: "" };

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

function applyLanguage(lang) {
  currentLang = lang === "th" ? "th" : "en";
  try {
    localStorage.setItem("pose-lang", currentLang);
  } catch (e) {}

  if (elements.langLabel) {
    elements.langLabel.textContent = currentLang.toUpperCase();
  }

  if (elements.langToggle) {
    elements.langToggle.setAttribute("aria-label", currentLang === "th" ? "Switch to English" : "เปลี่ยนเป็นภาษาไทย");
    elements.langToggle.setAttribute("title", currentLang === "th" ? "Switch to English" : "เปลี่ยนเป็นภาษาไทย");
  }

  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const key = el.getAttribute("data-i18n");
    if (translations[currentLang] && translations[currentLang][key]) {
      el.textContent = translations[currentLang][key];
    }
  });

  document.querySelectorAll(".landmark-name").forEach((el) => {
    const idx = parseInt(el.getAttribute("data-index"), 10);
    if (!isNaN(idx) && translations[currentLang].landmarks[idx]) {
      el.textContent = translations[currentLang].landmarks[idx];
    }
  });

  refreshStatus();
}

function initLanguage() {
  let savedLang = "th";
  try {
    savedLang = localStorage.getItem("pose-lang") || "th";
  } catch (e) {}
  applyLanguage(savedLang);

  if (elements.langToggle) {
    elements.langToggle.addEventListener("click", () => {
      const nextLang = currentLang === "th" ? "en" : "th";
      applyLanguage(nextLang);
    });
  }
}

function setStatusKey(key, type = "", metrics = "", args = null) {
  lastStatusState = { key, type, metrics, args, rawMessage: "" };
  refreshStatus();
}

function setStatusRaw(rawMessage, type = "", metrics = "") {
  lastStatusState = { key: "", type, metrics, args: null, rawMessage };
  refreshStatus();
}

function refreshStatus() {
  const { key, type, metrics, args, rawMessage } = lastStatusState;
  elements.status.className = `status ${type}`.trim();
  elements.metrics.textContent = metrics;

  if (rawMessage) {
    elements.statusText.textContent = rawMessage;
    return;
  }

  if (!key) return;
  const langObj = translations[currentLang] || translations.en;
  const val = langObj[key];
  if (typeof val === "function") {
    elements.statusText.textContent = val(args);
  } else if (typeof val === "string") {
    elements.statusText.textContent = val;
  } else {
    elements.statusText.textContent = key;
  }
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
  setStatusKey(showImage ? "status_idle_image" : "status_idle_webcam");
}

function showSelectedImage(file) {
  if (!file || !["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    setStatusKey("status_invalid_file", "error");
    return;
  }

  if (file.size > 12 * 1024 * 1024) {
    setStatusKey("status_file_too_large", "error");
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
  setStatusKey("status_image_ready");
}

async function detectPose() {
  if (!selectedFile) return;

  elements.runImage.disabled = true;
  setStatusKey("status_detecting", "loading");

  const data = new FormData();
  data.append("image", selectedFile);
  for (const [key, value] of settingsParams()) data.append(key, value);

  try {
    const response = await fetch("/api/detect", { method: "POST", body: data });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Detection failed.");

    elements.imageResult.src = result.image;
    if (result.poseCount === 0) {
      setStatusKey("status_no_pose", "");
    } else {
      setStatusKey("status_poses_found", "success", `${result.inferenceMs.toFixed(1)} ms`, result.poseCount);
    }
  } catch (error) {
    setStatusRaw(error.message, "error");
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
  setStatusKey("status_webcam_running", "success");
}

function handleWebcamError() {
  if (!webcamRunning) return;
  webcamRunning = false;
  elements.webcamStream.removeAttribute("src");
  elements.webcamStream.hidden = true;
  elements.cameraPlaceholder.hidden = false;
  elements.startCamera.disabled = false;
  elements.stopCamera.disabled = true;
  setStatusKey("status_webcam_error", "error");
}

function stopWebcam() {
  webcamRunning = false;
  elements.webcamStream.removeAttribute("src");
  elements.webcamStream.hidden = true;
  elements.cameraPlaceholder.hidden = false;
  elements.startCamera.disabled = false;
  elements.stopCamera.disabled = true;
  setStatusKey("status_webcam_stopped");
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
initLanguage();
updateSliderOutputs();

