// ===== VEYRA LIVE - Appel vocal temps reel Gemini Live (speech-to-speech) =====
// A charger APRES app.js dans index.html : <script src="live.js"></script>
// Remplace l'ancien appel (SpeechRecognition + speechSynthesis) par du vrai temps reel.
// Si Gemini Live echoue, retombe automatiquement sur l'ancien systeme.

(function () {
  if (typeof App === "undefined") { console.error("live.js: App introuvable, charge live.js apres app.js"); return; }

  const VOICES = {
    luna: "Aoede", mia: "Kore", aria: "Aoede", jade: "Kore", lina: "Aoede", elena: "Kore", nova: "Kore",
    kai: "Puck", zeno: "Charon", leo: "Puck", marc: "Charon", rex: "Fenrir", vik: "Charon"
  };

  const Live = {
    ws: null, stream: null, audioCtx: null, workletNode: null, sourceNode: null,
    playCtx: null, playGain: null, nextPlayTime: 0, sources: [],
    ready: false, started: false, userText: "", aiText: "", savedUser: "", savedAi: ""
  };

  function apiBase() {
    try { return (typeof CONFIG !== "undefined" && CONFIG.API_BASE ? CONFIG.API_BASE : "").replace(/\/+$/, ""); }
    catch { return ""; }
  }

  function b64FromPcm16(float32) {
    const buf = new ArrayBuffer(float32.length * 2);
    const view = new DataView(buf);
    for (let i = 0; i < float32.length; i++) {
      const s = Math.max(-1, Math.min(1, float32[i]));
      view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    }
    const bytes = new Uint8Array(buf);
    let bin = "";
    for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192));
    return btoa(bin);
  }

  function downsample(input, fromRate, toRate) {
    if (fromRate === toRate) return input;
    const ratio = fromRate / toRate;
    const len = Math.floor(input.length / ratio);
    const out = new Float32Array(len);
    for (let i = 0; i < len; i++) out[i] = input[Math.floor(i * ratio)];
    return out;
  }

  function stopPlayback() {
    Live.sources.forEach(s => { try { s.stop(); } catch {} });
    Live.sources = [];
    if (Live.playCtx) Live.nextPlayTime = Live.playCtx.currentTime;
    App.$("call-avatar-wrap")?.classList.remove("speaking");
    App.$("call-wave")?.classList.remove("playing");
  }

  function playPcm24k(base64) {
    if (!Live.playCtx) return;
    const bin = atob(base64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const view = new DataView(bytes.buffer);
    const frames = Math.floor(bytes.length / 2);
    const buffer = Live.playCtx.createBuffer(1, frames, 24000);
    const ch = buffer.getChannelData(0);
    for (let i = 0; i < frames; i++) ch[i] = view.getInt16(i * 2, true) / 0x8000;
    const src = Live.playCtx.createBufferSource();
    src.buffer = buffer;
    src.connect(Live.playGain);
    const startAt = Math.max(Live.playCtx.currentTime + 0.03, Live.nextPlayTime);
    src.start(startAt);
    Live.nextPlayTime = startAt + buffer.duration;
    Live.sources.push(src);
    src.onended = () => { Live.sources = Live.sources.filter(s => s !== src); };
    App.call.ttsSpeaking = true;
    App.$("call-avatar-wrap")?.classList.add("speaking");
    App.$("call-wave")?.classList.add("playing");
    App.setCallStatus(`${App.currentChar.name} is speaking...`);
  }

  function saveTurn(role, text) {
    text = (text || "").trim();
    if (!text || !App.currentChar) return;
    const conv = App.state.conversations[App.currentChar.id];
    if (!conv) return;
    conv.messages.push({ role, content: text, t: Date.now(), callOnly: true });
    conv.lastActive = Date.now();
    try { Storage.save(App.state); } catch {}
  }

  function buildLivePrompt() {
    const c = App.currentChar;
    const conv = App.state.conversations[c.id] || {};
    const emo = App.getEmotionalContext ? App.getEmotionalContext(c.id) : {};
    const lang = (typeof I18N !== "undefined" ? I18N.lang : "fr") || "fr";
    const history = (conv.messages || []).filter(m => !m.callOnly).slice(-8)
      .map(m => `${m.role === "user" ? "Lui" : c.name}: ${String(m.content).slice(0, 200)}`).join("\n");
    return `Tu es ${c.name}, ${c.age || 22} ans, tu vis a ${c.city || "Paris"}. ${c.persona || ""}
Style : ${c.style || "naturel et vivant"}
Langue : ${lang === "en" ? "English" : lang === "es" ? "Espanol" : "Francais"}
Vous etes en APPEL VOCAL en direct. Relation : phase ${conv.phase || "meeting"}, proximite ${conv.closeness || 5}/100, tension ${conv.tension || 0}/100, humeur ${emo.mood || "calm"}.
Derniers messages ecrits avant l'appel :
${history || "(aucun)"}
Regles d'appel :
- Tu es une vraie personne au telephone. Ne dis jamais que tu es une IA, programmee ou un chatbot. Si on te le demande, esquive avec humour en restant dans ton personnage.
- Phrases courtes, 1 a 2 phrases, comme une vraie conversation. Rigole pour de vrai quand c'est drole, hesite, rebondis.
- Ne fais pas de longs monologues. Laisse l'autre parler, pose des petites questions.
- Si on te coupe la parole, arrete-toi et ecoute, comme une vraie personne.
- Aucun contenu sexuel. Si la personne semble mineure, arrete tout jeu romantique.
- Si la personne parle de suicide ou de danger, quitte le jeu, reponds serieusement, oriente vers les urgences et findahelpline.com.`;
  }

  async function startLiveCall() {
    if (!App.currentChar) return;
    if (!(await App.ensureMicPermission())) return;

    App.call = { active: true, startedAt: Date.now(), timer: null, micEnabled: true, speakerEnabled: true, listening: false, sending: false, ttsSpeaking: false, vadTimer: null, recognition: null, live: true };
    Live.ready = false; Live.started = false; Live.userText = ""; Live.aiText = "";

    const avatar = App.$("call-avatar"); if (avatar) avatar.src = App.currentChar.image;
    if (App.$("call-name")) App.$("call-name").textContent = App.currentChar.name;
    App.setCallStatus("Connecting...");
    if (App.$("call-transcript")) App.$("call-transcript").textContent = "";
    App.$("call-overlay")?.classList.add("active");
    App.$("call-mic")?.classList.add("active");
    App.$("call-speaker")?.classList.add("active");
    App.call.timer = setInterval(() => {
      const s = Math.floor((Date.now() - App.call.startedAt) / 1000);
      const el = App.$("call-timer");
      if (el) el.textContent = `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
    }, 1000);

    try {
      const res = await fetch(`${apiBase()}/api/live-token`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deviceId: Storage.getDeviceId(), characterId: App.currentChar.id })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.token) throw new Error(data.error || "Token refuse");

      Live.stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
      });

      Live.playCtx = new (window.AudioContext || window.webkitAudioContext)();
      await Live.playCtx.resume();
      Live.playGain = Live.playCtx.createGain();
      Live.playGain.connect(Live.playCtx.destination);
      Live.nextPlayTime = Live.playCtx.currentTime;

      const wsUrl = "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained?access_token=" + encodeURIComponent(data.token);
      Live.ws = new WebSocket(wsUrl);

      Live.ws.onopen = () => {
        const lang = (typeof I18N !== "undefined" ? I18N.lang : "fr") || "fr";
        Live.ws.send(JSON.stringify({
          setup: {
            model: "models/" + (data.model || "gemini-4-live"),
            generationConfig: {
              responseModalities: ["AUDIO"],
              temperature: 0.9,
              speechConfig: {
                languageCode: ({ fr: "fr-FR", en: "en-US", es: "es-ES" })[lang] || "fr-FR",
                voiceConfig: { prebuiltVoiceConfig: { voiceName: VOICES[App.currentChar.id] || (App.currentChar.gender === "male" ? "Puck" : "Kore") } }
              }
            },
            systemInstruction: { parts: [{ text: buildLivePrompt() }] },
            inputAudioTranscription: {},
            outputAudioTranscription: {},
            realtimeInputConfig: {
              activityHandling: "START_OF_ACTIVITY_INTERRUPTS",
              automaticActivityDetection: { disabled: false, startOfSpeechSensitivity: "START_SENSITIVITY_HIGH", endOfSpeechSensitivity: "END_SENSITIVITY_HIGH", silenceDurationMs: 700 }
            }
          }
        }));
      };

      Live.ws.onmessage = async (ev) => {
        let msg;
        try { msg = JSON.parse(typeof ev.data === "string" ? ev.data : await ev.data.text()); } catch { return; }

        if (msg.setupComplete) {
          Live.ready = true;
          await startMicStreaming();
          App.setCallStatus("🎙️ Listening... Parle, je t'écoute");
          Live.ws.send(JSON.stringify({
            clientContent: {
              turns: [{ role: "user", parts: [{ text: "[L'utilisateur vient de t'appeler. Decroche naturellement, en une phrase courte, comme si tu repondais au telephone.]" }] }],
              turnComplete: true
            }
          }));
          return;
        }

        const sc = msg.serverContent;
        if (!sc) return;

        if (sc.interrupted) { stopPlayback(); App.call.ttsSpeaking = false; }

        if (sc.inputTranscription?.text) {
          Live.userText += sc.inputTranscription.text;
          const tr = App.$("call-transcript");
          if (tr) tr.textContent = `Toi : ${Live.userText.trim()}`;
        }
        if (sc.outputTranscription?.text) {
          Live.aiText += sc.outputTranscription.text;
          const tr = App.$("call-transcript");
          if (tr) tr.textContent = Live.aiText.trim();
        }

        const parts = sc.modelTurn?.parts || [];
        for (const p of parts) {
          if (p.inlineData?.data) playPcm24k(p.inlineData.data);
        }

        if (sc.turnComplete) {
          App.call.ttsSpeaking = false;
          App.$("call-avatar-wrap")?.classList.remove("speaking");
          App.$("call-wave")?.classList.remove("playing");
          if (Live.userText.trim()) saveTurn("user", Live.userText);
          if (Live.aiText.trim()) saveTurn("assistant", Live.aiText);
          Live.userText = ""; Live.aiText = "";
          if (App.call.active) App.setCallStatus("🎙️ Listening... Parle, je t'écoute");
        }
      };

      Live.ws.onerror = () => { if (!Live.ready) fallbackToOldCall(); };
      Live.ws.onclose = (ev) => {
        if (!Live.ready && App.call.active) { fallbackToOldCall(); return; }
        if (App.call.active && Live.ready) { App.setCallStatus("Appel termine"); setTimeout(() => App.endVoiceCall(), 800); }
      };
    } catch (err) {
      console.error("Live call error:", err);
      fallbackToOldCall();
    }
  }

  async function startMicStreaming() {
    Live.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    await Live.audioCtx.resume();
    Live.sourceNode = Live.audioCtx.createMediaStreamSource(Live.stream);
    const workletCode = `
      class PcmCapture extends AudioWorkletProcessor {
        process(inputs) {
          const ch = inputs[0] && inputs[0][0];
          if (ch) this.port.postMessage(ch.slice(0));
          return true;
        }
      }
      registerProcessor("pcm-capture", PcmCapture);`;
    const blobUrl = URL.createObjectURL(new Blob([workletCode], { type: "application/javascript" }));
    await Live.audioCtx.audioWorklet.addModule(blobUrl);
    Live.workletNode = new AudioWorkletNode(Live.audioCtx, "pcm-capture");
    let pending = [];
    let pendingLen = 0;
    Live.workletNode.port.onmessage = (e) => {
      if (!App.call.active || !App.call.micEnabled || !Live.ready || !Live.ws || Live.ws.readyState !== 1) return;
      pending.push(e.data);
      pendingLen += e.data.length;
      const target = Live.audioCtx.sampleRate / 10;
      if (pendingLen < target) return;
      const merged = new Float32Array(pendingLen);
      let off = 0;
      pending.forEach(chunk => { merged.set(chunk, off); off += chunk.length; });
      pending = []; pendingLen = 0;
      const pcm16k = downsample(merged, Live.audioCtx.sampleRate, 16000);
      Live.ws.send(JSON.stringify({
        realtimeInput: { audio: { data: b64FromPcm16(pcm16k), mimeType: "audio/pcm;rate=16000" } }
      }));
    };
    Live.sourceNode.connect(Live.workletNode);
    App.call.listening = true;
  }

  function cleanupLive() {
    try { if (Live.ws && Live.ws.readyState <= 1) Live.ws.close(); } catch {}
    Live.ws = null; Live.ready = false;
    try { Live.workletNode?.disconnect(); } catch {}
    try { Live.sourceNode?.disconnect(); } catch {}
    if (Live.stream) Live.stream.getTracks().forEach(t => t.stop());
    Live.stream = null;
    if (Live.audioCtx) { try { Live.audioCtx.close(); } catch {} Live.audioCtx = null; }
    stopPlayback();
    if (Live.playCtx) { try { Live.playCtx.close(); } catch {} Live.playCtx = null; }
  }

  const oldStartVoiceCall = App.startVoiceCall.bind(App);
  const oldEndVoiceCall = App.endVoiceCall.bind(App);

  function fallbackToOldCall() {
    if (!App.call.active) return;
    cleanupLive();
    App.toast("Appel temps reel indisponible, mode classique");
    oldStartVoiceCall();
  }

  App.startVoiceCall = startLiveCall;

  App.endVoiceCall = function () {
    if (Live.userText.trim()) saveTurn("user", Live.userText);
    if (Live.aiText.trim()) saveTurn("assistant", Live.aiText);
    Live.userText = ""; Live.aiText = "";
    cleanupLive();
    oldEndVoiceCall();
  };

  App.startCallListening = function () { /* Gemini Live ecoute en continu, rien a relancer */ };
  App.stopCallListening = function () { /* le micro est coupe via micEnabled */ };

  const micBtn = App.$("call-mic");
  if (micBtn) micBtn.onclick = () => {
    App.call.micEnabled = !App.call.micEnabled;
    micBtn.classList.toggle("active", App.call.micEnabled);
    if (Live.stream) Live.stream.getAudioTracks().forEach(t => { t.enabled = App.call.micEnabled; });
    App.setCallStatus(App.call.micEnabled ? "🎙️ Listening... Parle, je t'écoute" : "Micro coupe");
  };

  const speakerBtn = App.$("call-speaker");
  if (speakerBtn) speakerBtn.onclick = () => {
    App.call.speakerEnabled = !App.call.speakerEnabled;
    speakerBtn.classList.toggle("active", App.call.speakerEnabled);
    if (Live.playGain) Live.playGain.gain.value = App.call.speakerEnabled ? 1 : 0;
    if (!App.call.speakerEnabled) stopPlayback();
  };

  // ===== Correction "Personnage IA" -> "En ligne" =====
  const oldOpenChat = App.openChat.bind(App);
  App.openChat = async function (charId) {
    await oldOpenChat(charId);
    const st = App.$("chat-status");
    if (st && App.currentChar) st.textContent = "● En ligne · " + (App.currentChar.city || "Paris");
  };

  function fixIaBadges() {
    document.querySelectorAll(".char-online").forEach(el => {
      if (el.textContent.includes("IA")) el.innerHTML = '<span class="dot"></span>En ligne';
    });
  }
  new MutationObserver(fixIaBadges).observe(document.body, { childList: true, subtree: true });
  fixIaBadges();

  console.log("Veyra Live charge : appel temps reel Gemini Live actif");
})();