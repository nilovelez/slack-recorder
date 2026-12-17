// Mixes the audio for the recording, in the huddle window:
//
// - the attendees: the huddle's mixed remote audio, an <audio> element in the
//   main tab (the huddle window's opener);
// - the person recording: their own microphone, which is not in that mix. It
//   is silenced whenever they are muted in Slack, so the recording never has
//   what the call did not hear.
//
// Create it from a user gesture (the Record button): the AudioContext needs one.
globalThis.SR = globalThis.SR || {};

SR.createAudioMixer = async () => {
  const S = SR.selectors;
  const ctx = new AudioContext({ sampleRate: 48000 });
  await ctx.resume();
  const destination = ctx.createMediaStreamDestination();
  const status = { remote: 'missing', microphone: 'off', error: null };

  // Attendees -----------------------------------------------------------------

  let remoteStream = null;
  let remoteSource = null;

  function findRemoteStream() {
    try {
      const main = window.opener;
      const el = main && main.document.querySelector(S.huddleAudio);
      return el && el.srcObject ? el.srcObject : null;
    } catch (error) {
      status.error = `remote audio: ${error.message}`;
      return null;
    }
  }

  // Slack may replace the stream (for example after reconnecting), so it is
  // checked again every couple of seconds.
  function attachRemote() {
    const stream = findRemoteStream();
    if (stream === remoteStream) return;
    if (remoteSource) remoteSource.disconnect();
    remoteSource = null;
    remoteStream = stream;
    if (stream && stream.getAudioTracks().length) {
      remoteSource = ctx.createMediaStreamSource(stream);
      remoteSource.connect(destination);
      status.remote = 'connected';
    } else {
      status.remote = 'missing';
    }
  }
  attachRemote();
  const remoteTimer = setInterval(attachRemote, 2000);

  // Person recording ----------------------------------------------------------

  let micStream = null;
  const micGain = ctx.createGain();
  micGain.connect(destination);

  function applyMute(state) {
    const muted = !state || state.selfMuted;
    micGain.gain.setTargetAtTime(muted ? 0 : 1, ctx.currentTime, 0.02);
    if (micStream) status.microphone = muted ? 'muted' : 'on';
  }

  try {
    micStream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    });
    ctx.createMediaStreamSource(micStream).connect(micGain);
  } catch (error) {
    status.microphone = 'unavailable';
    status.error = `microphone: ${error.message}`;
  }
  applyMute(SR.huddleState.get());
  const unsubscribe = SR.huddleState.subscribe(applyMute);

  return {
    track: destination.stream.getAudioTracks()[0],
    status,
    stop() {
      clearInterval(remoteTimer);
      unsubscribe();
      if (micStream) micStream.getTracks().forEach((t) => t.stop());
      ctx.close();
    },
  };
};
