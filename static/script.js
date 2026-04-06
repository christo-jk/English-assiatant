// ══════════════════════════════════════════════
//  AI English Learning Assistant — Frontend JS
// ══════════════════════════════════════════════

// ── Tab Switching ──────────────────────────
document.querySelectorAll(".tab-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
    document.querySelectorAll(".tab-content").forEach(s => s.classList.remove("active"));
    btn.classList.add("active");
    document.getElementById(`tab-${btn.dataset.tab}`).classList.add("active");
  });
});


// ── Loader ─────────────────────────────────
const loader     = document.getElementById("loader");
const loaderText = document.getElementById("loader-text");
function showLoader(text = "Processing...") {
  loaderText.textContent = text;
  loader.classList.remove("hidden");
}
function hideLoader() { loader.classList.add("hidden"); }


// ══════════════════════════════════════════════
//  GRAMMAR CHECK
// ══════════════════════════════════════════════

const grammarBtn       = document.getElementById("grammar-btn");
const grammarClearBtn  = document.getElementById("grammar-clear-btn");
const grammarInput     = document.getElementById("grammar-input");
const grammarResult    = document.getElementById("grammar-result");
const grammarScore     = document.getElementById("grammar-score");
const grammarScoreBar  = document.getElementById("grammar-score-bar");
const grammarOriginal  = document.getElementById("grammar-original");
const grammarCorrected = document.getElementById("grammar-corrected");
const grammarErrors    = document.getElementById("grammar-errors");
const grammarErrorsSec = document.getElementById("grammar-errors-section");

grammarBtn.addEventListener("click", checkGrammar);
grammarClearBtn.addEventListener("click", () => {
  grammarInput.value = "";
  grammarResult.classList.add("hidden");
  grammarInput.focus();
});
grammarInput.addEventListener("keydown", e => {
  if (e.ctrlKey && e.key === "Enter") checkGrammar();
});

async function checkGrammar() {
  const text = grammarInput.value.trim();
  if (!text) { alert("Please type a sentence first."); return; }

  showLoader("Checking grammar...");
  try {
    const res  = await fetch("/api/grammar", {
      method:  "POST",
      headers: { "Content-Type": "application/json" },
      body:    JSON.stringify({ text }),
    });
    const data = await res.json();

    grammarOriginal.textContent  = data.original  || text;
    grammarCorrected.textContent = data.corrected || text;
    setScorePill(grammarScore, grammarScoreBar, data.score ?? 100);
    renderErrors(grammarErrors, grammarErrorsSec, data.errors || []);
    grammarResult.classList.remove("hidden");

  } catch (err) {
    alert("Error: " + err.message);
  } finally {
    hideLoader();
  }
}


// ══════════════════════════════════════════════
//  AI CHATBOT
// ══════════════════════════════════════════════

const chatMessages = document.getElementById("chat-messages");
const chatInput    = document.getElementById("chat-input");
const chatSendBtn  = document.getElementById("chat-send-btn");
const resetBtn     = document.getElementById("reset-btn");
const levelBadge   = document.getElementById("level-badge");

chatSendBtn.addEventListener("click", sendChat);
chatInput.addEventListener("keydown", e => {
  if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendChat(); }
});

resetBtn.addEventListener("click", async () => {
  if (!confirm("Reset the conversation? This will clear all chat history.")) return;
  await fetch("/api/chat/reset", { method: "POST" });
  chatMessages.innerHTML = `
    <div class="message bot">
      <div class="msg-avatar">AI</div>
      <div class="bubble">Conversation reset! Let's start fresh. What would you like to discuss?</div>
    </div>`;
  levelBadge.textContent = "Beginner";
  levelBadge.className   = "level-badge beginner";
});

async function sendChat() {
  const message = chatInput.value.trim();
  if (!message) return;

  chatInput.value = "";
  appendMessage("user", message);

  const typingId = appendTyping();
  try {
    const res  = await fetch("/api/chat", {
      method:  "POST",
      headers: { "Content-Type": "application/json" },
      body:    JSON.stringify({ message }),
    });
    const data = await res.json();
    removeTyping(typingId);

    appendMessage("bot", data.error ? "Error: " + data.error : data.reply);

    if (data.level) {
      const lvl = data.level.toLowerCase();
      levelBadge.textContent = lvl.charAt(0).toUpperCase() + lvl.slice(1);
      levelBadge.className   = `level-badge ${lvl}`;
    }
  } catch (err) {
    removeTyping(typingId);
    appendMessage("bot", "Network error. Please try again.");
  }
}

function appendMessage(role, text) {
  const div = document.createElement("div");
  div.className = `message ${role}`;
  div.innerHTML = role === "bot"
    ? `<div class="msg-avatar">AI</div><div class="bubble">${escapeHtml(text)}</div>`
    : `<div class="bubble">${escapeHtml(text)}</div>`;
  chatMessages.appendChild(div);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

let _tc = 0;
function appendTyping() {
  const id  = "typing-" + (++_tc);
  const div = document.createElement("div");
  div.id        = id;
  div.className = "message bot";
  div.innerHTML = `<div class="msg-avatar">AI</div><div class="bubble" style="opacity:.55;font-style:italic">Typing...</div>`;
  chatMessages.appendChild(div);
  chatMessages.scrollTop = chatMessages.scrollHeight;
  return id;
}
function removeTyping(id) {
  const el = document.getElementById(id);
  if (el) el.remove();
}


// ══════════════════════════════════════════════
//  VOICE PRACTICE
// ══════════════════════════════════════════════

const recordBtn        = document.getElementById("record-btn");
const recordStatus     = document.getElementById("record-status");
const recordTimer      = document.getElementById("record-timer");
const voiceResult      = document.getElementById("voice-result");
const voiceScore       = document.getElementById("voice-score");
const voiceScoreBar    = document.getElementById("voice-score-bar");
const voiceSpoken      = document.getElementById("voice-spoken");
const voiceCorrected   = document.getElementById("voice-corrected");
const voiceFeedback    = document.getElementById("voice-feedback");
const voiceErrors      = document.getElementById("voice-errors");
const voiceErrorsSec   = document.getElementById("voice-errors-section");

// Upload elements
const dropZone         = document.getElementById("drop-zone");
const audioFileInput   = document.getElementById("audio-file-input");
const uploadAnalyzeBtn = document.getElementById("upload-analyze-btn");
const dropLabel        = document.getElementById("drop-label");

// ── Live Recording ───────────────────────────
let mediaRecorder  = null;
let audioChunks    = [];
let isRecording    = false;
let timerInterval  = null;
let recordSeconds  = 0;

recordBtn.addEventListener("click", toggleRecording);

async function toggleRecording() {
  if (!isRecording) {
    await startRecording();
  } else {
    stopRecording();
  }
}

async function startRecording() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    mediaRecorder = new MediaRecorder(stream);
    audioChunks   = [];

    mediaRecorder.ondataavailable = e => { if (e.data.size > 0) audioChunks.push(e.data); };
    mediaRecorder.onstop = async () => {
      stream.getTracks().forEach(t => t.stop());
      clearInterval(timerInterval);
      const blob = new Blob(audioChunks, { type: "audio/webm" });
      await submitAudio(blob, "recording.webm");
    };

    mediaRecorder.start();
    isRecording   = true;
    recordSeconds = 0;

    recordBtn.innerHTML = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><rect x="6" y="6" width="12" height="12" rx="2"/></svg> Stop Recording`;
    recordBtn.classList.add("recording");
    recordStatus.classList.remove("hidden");

    timerInterval = setInterval(() => {
      recordSeconds++;
      recordTimer.textContent = `Recording ${recordSeconds}s`;
    }, 1000);

  } catch (err) {
    alert("Microphone access denied or not available:\n" + err.message);
  }
}

function stopRecording() {
  if (mediaRecorder && mediaRecorder.state !== "inactive") mediaRecorder.stop();
  isRecording = false;
  clearInterval(timerInterval);
  recordBtn.innerHTML = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/></svg> Start Recording`;
  recordBtn.classList.remove("recording");
  recordStatus.classList.add("hidden");
}


// ── File Upload ──────────────────────────────
let selectedFile = null;

// Click to browse
dropZone.addEventListener("click", () => audioFileInput.click());

audioFileInput.addEventListener("change", () => {
  const file = audioFileInput.files[0];
  if (file) setSelectedFile(file);
});

// Drag and drop
dropZone.addEventListener("dragover", e => {
  e.preventDefault();
  dropZone.classList.add("dragover");
});
dropZone.addEventListener("dragleave", () => dropZone.classList.remove("dragover"));
dropZone.addEventListener("drop", e => {
  e.preventDefault();
  dropZone.classList.remove("dragover");
  const file = e.dataTransfer.files[0];
  if (file && file.type.startsWith("audio/")) {
    setSelectedFile(file);
  } else {
    alert("Please drop an audio file (MP3, WAV, M4A, WebM, OGG).");
  }
});

function setSelectedFile(file) {
  selectedFile = file;
  dropZone.classList.add("file-selected");
  dropLabel.innerHTML = `<strong>${file.name}</strong> (${(file.size / 1024).toFixed(1)} KB)`;
  uploadAnalyzeBtn.classList.remove("hidden");
}

uploadAnalyzeBtn.addEventListener("click", async () => {
  if (!selectedFile) return;
  await submitAudio(selectedFile, selectedFile.name);
  // Reset drop zone after analysis
  selectedFile = null;
  dropZone.classList.remove("file-selected");
  dropLabel.innerHTML = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="16 16 12 12 8 16"/><line x1="12" y1="12" x2="12" y2="21"/><path d="M20.39 18.39A5 5 0 0 0 18 9h-1.26A8 8 0 1 0 3 16.3"/></svg>Drag &amp; drop or <u>browse</u>`;
  uploadAnalyzeBtn.classList.add("hidden");
  audioFileInput.value = "";
});


// ── Shared: Submit Audio to API ──────────────
async function submitAudio(blobOrFile, filename) {
  showLoader("Loading...");

  const formData = new FormData();
  formData.append("audio", blobOrFile, filename);

  try {
    const res  = await fetch("/api/voice", { method: "POST", body: formData });
    const data = await res.json();

    if (data.error) { alert("Voice error: " + data.error); return; }

    voiceSpoken.textContent    = data.spoken    || "";
    voiceCorrected.textContent = data.corrected || "";
    voiceFeedback.textContent  = data.feedback  || "";

    setScorePill(voiceScore, voiceScoreBar, data.score ?? 100);
    renderErrors(voiceErrors, voiceErrorsSec, data.errors || []);
    voiceResult.classList.remove("hidden");
    voiceResult.scrollIntoView({ behavior: "smooth", block: "nearest" });

  } catch (err) {
    alert("Upload error: " + err.message);
  } finally {
    hideLoader();
  }
}


// ══════════════════════════════════════════════
//  Shared Utilities
// ══════════════════════════════════════════════

function setScorePill(pill, bar, score) {
  pill.textContent = score + "/100";
  pill.className   = "score-pill";
  bar.className    = "score-bar";
  bar.style.width  = "0%";

  let cls;
  if (score >= 80)      cls = "good";
  else if (score >= 50) cls = "ok";
  else                  cls = "bad";

  pill.classList.add(cls);
  bar.classList.add(cls);

  // Animate bar after paint
  requestAnimationFrame(() => {
    requestAnimationFrame(() => { bar.style.width = score + "%"; });
  });
}

function renderErrors(listEl, sectionEl, errors) {
  listEl.innerHTML = "";
  if (errors.length === 0) {
    sectionEl.classList.add("hidden");
    return;
  }
  errors.forEach(err => {
    const li = document.createElement("li");
    li.innerHTML = `
      <strong>${escapeHtml(err.message)}</strong><br/>
      Found: <span class="bad-word">"${escapeHtml(err.bad_text)}"</span>
      ${err.suggestions && err.suggestions.length
        ? ` &rarr; Try: <span class="suggestion">"${escapeHtml(err.suggestions[0])}"</span>`
        : ""}`;
    listEl.appendChild(li);
  });
  sectionEl.classList.remove("hidden");
}

function escapeHtml(str) {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\n/g, "<br/>");
}
