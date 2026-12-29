// Cast order matches the portraits. Rate and pitch distinguish friends even
// on machines with only one installed English voice.
const parts = [
  ['Samantha|Ava|Zira|Aria', 1.06, 1.13],
  ['Evan|Alex|David|Guy', 1.03, 0.99],
  ['Serena|Kate|Hazel|Susan|Moira|Sonia', 0.91, 1.02],
  ['Daniel|Rishi|George|James|Ryan', 1.10, 1.08],
  ['Karen|Allison|Nicky|Jenny|Catherine', 1.12, 1.19],
  ['Nathan|Tom|Aaron|Oliver|Mark|Sean', 0.92, 0.86],
].map(([names, rate, pitch]) => ({ match: new RegExp('\\b(' + names + ')\\b', 'i'), rate, pitch }));

function assignVoices(available) {
  const installed = available.filter(v => v.localService === true && /^en([-_]|$)/i.test(v.lang));
  if (!installed.length) return [];
  // Prefer natural voices over cartoon and sound-effect voices on macOS.
  const natural = installed.filter(v => !/Albert|Bad News|Bahh|Bells|Boing|Bubbles|Cellos|Deranged|Fred|Good News|Hysterical|Jester|Junior|Organ|Superstar|Trinoids|Whisper|Wobble|Zarvox/i.test(v.name));
  const pool = natural.length ? natural : installed;
  const used = new Set();
  return parts.map(({match}, i) => {
    const score = v => {
      const part = parts.findIndex(p => p.match.test(v.name));
      const fit = match.test(v.name) ? 12 : part < 0 ? 3 : part % 2 === i % 2 ? 8 : 0;
      return fit + (used.has(v.name) ? 0 : 2) + (v.default ? 0.5 : 0);
    };
    const best = pool.reduce((a, b) => score(a) >= score(b) ? a : b);
    used.add(best.name);
    return best;
  });
}

export function voices(button, notify) {
  const synth = window.speechSynthesis;
  const Utterance = window.SpeechSynthesisUtterance;
  const icon = button.querySelector('use');
  let cast = [], active = false, sampled = false, line = null, pending = null, wait = 0;

  function display() {
    const label = active ? 'Turn off voices' : 'Turn on voices';
    button.title = label + ' (M)';
    button.setAttribute('aria-label', label);
    button.setAttribute('aria-pressed', String(active));
    icon.setAttribute('href', active ? '#speak' : '#silent');
  }

  function stop() {
    pending = null;
    if (!line) return;
    line = null; // Ignore late cancellation events from the previous line.
    synth.cancel();
  }

  function disable(reason) {
    active = false;
    clearTimeout(wait);
    stop();
    display();
    notify(reason);
  }

  function say(index, text) {
    if (!active || !parts[index] || !text) return;
    stop();
    if (!cast.length) {
      pending = [index, text];
      return;
    }
    try {
      const utterance = new Utterance(text);
      utterance.voice = cast[index];
      utterance.lang = cast[index].lang;
      utterance.pitch = parts[index].pitch;
      utterance.rate = parts[index].rate;
      utterance.onend = () => { if (line === utterance) line = null; };
      utterance.onerror = e => {
        if (line !== utterance) return;
        line = null;
        if (!['interrupted', 'canceled'].includes(e.error))
          disable('Voice playback failed. You can still read the dialogue.');
      };
      line = utterance;
      synth.speak(utterance);
    } catch {
      line = null;
      disable('Voices unavailable in this browser.');
    }
  }

  function refresh(expired = false) {
    try {
      cast = assignVoices(synth.getVoices());
    } catch {
      cast = [];
    }
    if (!active) return;
    clearTimeout(wait);
    if (!cast.length) {
      // Chromium can populate the list well after the first gesture.
      if (expired) disable('No local English voice found. Dialogue is still available.');
      else wait = setTimeout(() => refresh(true), 3000);
    } else if (pending || !sampled) {
      // An actual line of dialogue takes priority over the greeting.
      sampled = true;
      say(...(pending || [0, 'Hey! Glad you made it.']));
    }
  }

  function toggle() {
    if (active) return disable('Voices off');
    if (!synth?.getVoices || !Utterance) return notify('Voices unavailable in this browser.');
    active = true;
    display();
    refresh();
    if (active) notify(cast.length ? 'Voices on' : 'Checking for local English voices…');
  }

  display();
  button.addEventListener('click', toggle);
  synth?.addEventListener?.('voiceschanged', () => refresh());
  return {say, stop, toggle};
}
