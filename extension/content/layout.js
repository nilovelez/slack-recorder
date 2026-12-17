// The director decides which shot to show from the huddle state:
//
// - screen share active: the shared screen, with the sharer's camera (or, if it
//   is off, the current speaker's) in a corner;
// - someone has been speaking for a while: that person full frame;
// - otherwise: a grid with everyone.
//
// To avoid cutting on every interjection, a person only becomes the speaker
// after speaking for speakerHoldMs, and the shot goes back to the grid after
// silenceToGridMs without them speaking.
globalThis.SR = globalThis.SR || {};

SR.createDirector = ({ speakerHoldMs = 1500, silenceToGridMs = 5000 } = {}) => {
  const speakingSince = new Map();
  const lastSpokeAt = new Map();
  let speaker = null;

  function trackSpeaking(state, now) {
    const speaking = new Set(state ? state.speakingIds : []);
    for (const id of speaking) {
      if (!speakingSince.has(id)) speakingSince.set(id, now);
      lastSpokeAt.set(id, now);
    }
    for (const id of [...speakingSince.keys()]) {
      if (!speaking.has(id)) speakingSince.delete(id);
    }
  }

  function chooseSpeaker(state, now) {
    const present = new Set(state.participants.map((p) => p.userId));
    if (speaker && !present.has(speaker)) speaker = null;
    if (speaker && speakingSince.has(speaker)) return;

    let candidate = null;
    let candidateSince = Infinity;
    for (const [id, since] of speakingSince) {
      if (now - since >= speakerHoldMs && since < candidateSince) {
        candidate = id;
        candidateSince = since;
      }
    }
    if (candidate) {
      speaker = candidate;
      return;
    }
    if (speaker && now - (lastSpokeAt.get(speaker) || 0) >= silenceToGridMs) speaker = null;
  }

  return {
    // Returns { kind, key, userId?, pipUserId? }. key changes when the shot changes.
    update(state, now) {
      // The screen share shot does not need participant tiles, so it also works
      // in the compact view; the other shots do.
      if (!state || (!state.hasTiles && !state.screenshare)) return { kind: 'empty', key: 'empty' };
      trackSpeaking(state, now);
      chooseSpeaker(state, now);
      const hasCamera = (id) => Boolean(id) && state.cameraUserIds.includes(id);

      if (state.screenshare) {
        let pipUserId = null;
        if (hasCamera(state.screenshare.sharerUserId)) pipUserId = state.screenshare.sharerUserId;
        else if (hasCamera(speaker)) pipUserId = speaker;
        return { kind: 'screenshare', key: `screenshare:${pipUserId || ''}`, pipUserId };
      }
      if (!state.hasTiles) return { kind: 'empty', key: 'empty' };
      if (speaker) return { kind: 'speaker', key: `speaker:${speaker}`, userId: speaker };
      return { kind: 'grid', key: 'grid' };
    },
  };
};
