const ideaInput = document.getElementById("ideaInput");
const submitBtn = document.getElementById("submitBtn");
const previewTitle = document.getElementById("previewTitle");
const previewText = document.getElementById("previewText");
const chipTone = document.getElementById("chipTone");
const chipFocus = document.getElementById("chipFocus");
const metricConfidence = document.getElementById("metricConfidence");
const metricSpeed = document.getElementById("metricSpeed");
const chatMessages = document.getElementById("chatMessages");

const assistantUrl = "/api/assistant";
const pythonAssistantUrl = "http://127.0.0.1:8001/api/assistant";
const conversation = [];
const languageSelect = document.getElementById("languageSelect");
const voiceSelect = document.getElementById("voiceSelect");
const sttToggle = document.getElementById("sttToggle");
const ttsToggle = document.getElementById("ttsToggle");
const recognitionStatus = document.getElementById("recognitionStatus");
const ttsStatus = document.getElementById("ttsStatus");

const languages = [
  { code: "en-US", label: "English (US)" },
  { code: "en-GB", label: "English (UK)" },
  { code: "es-ES", label: "Español (España)" },
  { code: "fr-FR", label: "Français" },
  { code: "de-DE", label: "Deutsch" },
];

const speechRecognitionSupported =
  "SpeechRecognition" in window || "webkitSpeechRecognition" in window;
const speechSynthesisSupported = "speechSynthesis" in window;
const SpeechRecognition =
  window.SpeechRecognition || window.webkitSpeechRecognition || null;
let recognition = null;
let isRecognizing = false;
let synthVoices = [];
let selectedVoice = null;
let ttsEnabled = false;

function getTone(text) {
  if (/launch|product|brand|client/i.test(text)) return "Bold";
  if (/design|creative|story/i.test(text)) return "Creative";
  return "Professional";
}

function getFocus(text) {
  if (/growth|scale|market/i.test(text)) return "Growth Mode";
  if (/launch|launching|campaign/i.test(text)) return "Launch Ready";
  return "Focus Mode";
}

function getConfidence(text) {
  const length = text.trim().length;
  if (length > 80) return "96%";
  if (length > 40) return "92%";
  return "88%";
}

function formatTime() {
  return new Date().toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });
}

function escapeHtml(text) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\n/g, "<br>");
}

function renderConversation() {
  if (!conversation.length) {
    chatMessages.innerHTML =
      '<div class="message-bubble"><strong>Assistant</strong><p>Ask me about calculations, reminders, or simple tasks.</p><span class="message-time">just now</span></div>';
    return;
  }

  chatMessages.innerHTML = conversation
    .map(
      (message) => `
      <div class="message-row ${message.role}">
        <div class="message-bubble">
          <strong>${message.role === "user" ? "You" : "Assistant"}</strong>
          <p>${escapeHtml(message.text)}</p>
          <span class="message-time">${message.time}</span>
        </div>
      </div>
    `,
    )
    .join("");

  chatMessages.scrollTop = chatMessages.scrollHeight;
}

function updatePreview() {
  const value = ideaInput.value.trim();

  if (!value) {
    previewTitle.textContent = "Your assistant is ready.";
    previewText.textContent =
      "Ask for calculations, reminders, or simple plans.";
    chipTone.textContent = "Professional";
    chipFocus.textContent = "Focus Mode";
    metricConfidence.textContent = "92%";
    metricSpeed.textContent = "24/7";
    return;
  }

  const tone = getTone(value);
  const focus = getFocus(value);
  const confidence = getConfidence(value);
  const topic = value.split(/\s+/).slice(0, 4).join(" ");

  previewTitle.textContent = `A ${tone.toLowerCase()} direction for ${topic}`;
  previewText.textContent = `This request is shaping into a clear response that highlights ${focus.toLowerCase()}.`;
  chipTone.textContent = tone;
  chipFocus.textContent = focus;
  metricConfidence.textContent = confidence;
  metricSpeed.textContent = "Live";
}
 
function populateLanguageOptions() {
  if (!languageSelect) return;
  languageSelect.innerHTML = languages
    .map(
      (item) =>
        `<option value="${item.code}">${item.label}</option>`,
    )
    .join("");
}
 
function populateVoiceOptions() {
  if (!speechSynthesisSupported || !voiceSelect) return;
  synthVoices = speechSynthesis.getVoices();
  if (!synthVoices.length) {
    speechSynthesis.addEventListener("voiceschanged", populateVoiceOptions, {
      once: true,
    });
    return;
  }
 
  voiceSelect.innerHTML = synthVoices
    .map(
      (voice) =>
        `<option value="${encodeURIComponent(
          voice.name,
        )}">${voice.name} (${voice.lang})</option>`,
    )
    .join("");
 
  selectedVoice = synthVoices[0];
  voiceSelect.value = encodeURIComponent(selectedVoice.name);
}
 
function updateSelectedVoice() {
  if (!voiceSelect) return;
  const selectedName = decodeURIComponent(voiceSelect.value);
  selectedVoice = synthVoices.find((voice) => voice.name === selectedName) ||
    synthVoices[0];
}
 
function initSpeechRecognition() {
  if (!speechRecognitionSupported || !SpeechRecognition) return;
  recognition = new SpeechRecognition();
  recognition.continuous = false;
  recognition.interimResults = false;
  recognition.lang = languageSelect?.value || "en-US";
  recognition.maxAlternatives = 1;
 
  recognition.onresult = (event) => {
    const transcript = Array.from(event.results)
      .map((result) => result[0].transcript)
      .join(" ");
    ideaInput.value = transcript;
    updatePreview();
    recognitionStatus.textContent = "Voice input recorded. Edit or submit your request.";
  };
 
  recognition.onerror = (event) => {
    recognitionStatus.textContent = `Voice recognition error: ${event.error}`;
  };
 
  recognition.onend = () => {
    isRecognizing = false;
    if (sttToggle) sttToggle.textContent = "Start voice input";
  };
}
 
function toggleSpeechRecognition() {
  if (!recognition) return;
  if (isRecognizing) {
    recognition.stop();
    isRecognizing = false;
    if (sttToggle) sttToggle.textContent = "Start voice input";
    recognitionStatus.textContent = "Voice recognition stopped.";
    return;
  }
 
  recognition.lang = languageSelect?.value || "en-US";
  recognition.start();
  isRecognizing = true;
  if (sttToggle) sttToggle.textContent = "Stop voice input";
  recognitionStatus.textContent = "Listening... speak now.";
}
 
function toggleTTS() {
  ttsEnabled = !ttsEnabled;
  if (ttsToggle) {
    ttsToggle.textContent = `Read responses aloud: ${
      ttsEnabled ? "On" : "Off"
    }`;
  }
  if (ttsStatus) {
    ttsStatus.textContent = ttsEnabled
      ? "Assistant responses will be spoken aloud."
      : "Text-to-speech is disabled.";
  }
}
 
function speakText(text) {
  if (!speechSynthesisSupported || !ttsEnabled || !text) return;
  speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  if (selectedVoice) utterance.voice = selectedVoice;
  utterance.rate = 1;
  utterance.pitch = 1;
  speechSynthesis.speak(utterance);
}
 
function setupVoiceFeatures() {
  populateLanguageOptions();
  populateVoiceOptions();
 
  if (speechRecognitionSupported) {
    initSpeechRecognition();
  } else if (recognitionStatus) {
    recognitionStatus.textContent =
      "Speech recognition is unavailable in this browser.";
    if (sttToggle) sttToggle.disabled = true;
    if (languageSelect) languageSelect.disabled = true;
  }
 
  if (!speechSynthesisSupported) {
    if (ttsStatus) ttsStatus.textContent =
      "Text-to-speech is unavailable in this browser.";
    if (ttsToggle) ttsToggle.disabled = true;
    if (voiceSelect) voiceSelect.disabled = true;
  }
 
  if (ttsToggle) ttsToggle.addEventListener("click", toggleTTS);
  if (sttToggle) sttToggle.addEventListener("click", toggleSpeechRecognition);
  if (languageSelect) {
    languageSelect.addEventListener("change", () => {
      if (recognition) recognition.lang = languageSelect.value;
      if (recognitionStatus)
        recognitionStatus.textContent =
          `Recognition language set to ${languageSelect.selectedOptions[0]?.text || languageSelect.value}.`;
    });
  }
  if (voiceSelect) voiceSelect.addEventListener("change", updateSelectedVoice);
}
 
setupVoiceFeatures();
 
async function fetchAssistant(query) {
  const body = JSON.stringify({ query });
  const init = {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
  };
 
  const urls = [assistantUrl, pythonAssistantUrl];
 
  for (const url of urls) {
    try {
      const response = await fetch(url, init);
      if (!response.ok) {
        throw new Error(`Request failed with status ${response.status}`);
      }
      return await response.json();
    } catch (error) {
      if (url === pythonAssistantUrl) {
        throw error;
      }
    }
  }
}
 
async function sendPrompt() {
  const value = ideaInput.value.trim();
  if (!value) {
    previewTitle.textContent = "A little more detail helps.";
    previewText.textContent = "Try a calculation, reminder, or simple plan.";
    return;
  }

  conversation.push({ role: "user", text: value, time: formatTime() });
  renderConversation();
  ideaInput.value = "";
  updatePreview();

  submitBtn.disabled = true;
  submitBtn.textContent = "Thinking...";

  try {
    const data = await fetchAssistant(value);
    const answer =
      data.answer ||
      "I can assist with simple calculations, reminders, and brief task planning.";

    conversation.push({ role: "assistant", text: answer, time: formatTime() });
    renderConversation();

    previewTitle.textContent = data.title || "Assistant reply";
    previewText.textContent = answer;
    chipTone.textContent = data.tone || "Professional";
    chipFocus.textContent = data.focus || "Focus Mode";
    metricConfidence.textContent = data.confidence || "Ready";
    metricSpeed.textContent = data.speed || "Live";
    speakText(answer);
  } catch (error) {
    conversation.push({
      role: "assistant",
      text: "The local assistant could not be reached. Please try again.",
      time: formatTime(),
    });
    renderConversation();
    previewTitle.textContent = "Local assistant unavailable";
    previewText.textContent =
      "Could not connect to the assistant server. Start the Node backend with npm run dev or run the Python helper on port 8001.";
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = "Let's Begin";
    ideaInput.focus();
  }
}

submitBtn.addEventListener("click", sendPrompt);

ideaInput.addEventListener("input", updatePreview);
ideaInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    sendPrompt();
  }
});

renderConversation();
updatePreview();
