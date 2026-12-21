(function () {
  'use strict';

  class AppError extends Error {
    code;
    context;
    constructor(message, { code, cause, context = {} }) {
      super(message, { cause });
      this.name = "AppError";
      this.code = code;
      this.context = context;
    }
  }
  function describeError(error) {
    if (!(error instanceof Error)) return String(error);
    return error instanceof AppError || error.name === "Error" ? error.message : `${error.name}: ${error.message}`;
  }

  const TIMESLICE_MS = 1e3;
  const MIC_CONSTRAINTS = {
    channelCount: 1,
    noiseSuppression: true,
    echoCancellation: true,
    autoGainControl: true
  };
  const AUDIO_MIME_TYPES = ["audio/webm;codecs=opus", "audio/webm"];
  function pickMimeType(candidates) {
    const supported = candidates.find((type) => MediaRecorder.isTypeSupported(type));
    if (!supported) {
      throw new AppError("No supported recording format", {
        code: "UNSUPPORTED_MIME_TYPE",
        context: { candidates }
      });
    }
    return supported;
  }
  async function startRecorder(stream, mimeTypes, onChunk, bitsPerSecond) {
    const mimeType = pickMimeType(mimeTypes);
    const recorder = new MediaRecorder(stream, {
      mimeType,
      ...{}
    });
    recorder.addEventListener("dataavailable", (event) => {
      if (event.data.size > 0) onChunk(event.data);
    });
    const started = new Promise(
      (resolve) => recorder.addEventListener("start", () => resolve(Date.now()), { once: true })
    );
    recorder.start(TIMESLICE_MS);
    return { recorder, stream, mimeType, startedAtMs: await started };
  }
  async function startAudioRecorder(onChunk) {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: MIC_CONSTRAINTS }).catch((error) => {
      throw new AppError("Microphone access was not granted", {
        code: "MIC_PERMISSION_DENIED",
        cause: error,
        context: { constraint: "audio" }
      });
    });
    return startRecorder(stream, AUDIO_MIME_TYPES, onChunk);
  }
  function stopRecorder({ recorder, stream }) {
    return new Promise((resolve) => {
      function finish() {
        stream.getTracks().forEach((track) => track.stop());
        resolve(Date.now());
      }
      if (recorder.state === "inactive") return finish();
      recorder.addEventListener("stop", finish, { once: true });
      recorder.stop();
    });
  }

  const MIC_STATE_KEY = "__wnMicState";

  const POLL_MS = 500;
  const JSON_HEADERS = { "content-type": "application/json" };
  const status = document.getElementById("status");
  function setState(state, text) {
    globalThis[MIC_STATE_KEY] = state;
    document.body.dataset.state = state;
    if (status) status.textContent = text;
  }
  async function post(path, body, headers) {
    const response = await fetch(path, { method: "POST", body, headers });
    if (!response.ok) {
      throw new AppError("The collector refused a request", {
        code: "COLLECTOR_REQUEST_FAILED",
        context: { path, status: response.status }
      });
    }
  }
  async function waitForStop() {
    for (; ; ) {
      await new Promise((resolve) => setTimeout(resolve, POLL_MS));
      const response = await fetch("/mic/state");
      const { stopping } = await response.json();
      if (stopping) return;
    }
  }
  async function run() {
    let releaseUploads = () => void 0;
    let refused = false;
    let uploads = new Promise((resolve) => {
      releaseUploads = resolve;
    });
    const active = await startAudioRecorder((blob) => {
      if (refused) return;
      uploads = uploads.then(() => post("/mic/chunk", blob));
    });
    try {
      await post(
        "/mic/started",
        JSON.stringify({ startedAtMs: active.startedAtMs, mimeType: active.mimeType }),
        JSON_HEADERS
      );
    } catch (error) {
      refused = true;
      await stopRecorder(active);
      throw error;
    }
    releaseUploads();
    setState(
      "recording",
      "\u25CF Recording your voice. Go back to the other tab and do the walkthrough. Do not close this tab until you press Stop: closing it stops the voice recording."
    );
    await waitForStop();
    const endedAtMs = await stopRecorder(active);
    await uploads;
    await post("/mic/ended", JSON.stringify({ endedAtMs }), JSON_HEADERS);
    setState(
      "stopped",
      `Done. Your recording is being saved in ${document.body.dataset.folder ?? "your recordings folder"}. You can close this tab.`
    );
  }
  run().catch((error) => {
    const message = describeError(error.cause ?? error);
    setState("failed", `Microphone failed: ${message}. Tell Claude what this page says.`);
    void post("/mic/failed", JSON.stringify({ message }), JSON_HEADERS);
  });

})();
