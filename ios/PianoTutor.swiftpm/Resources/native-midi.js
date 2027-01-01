// Web MIDI for the native iPad app. Injected before the page loads; talks to MIDIBridge.swift.
// Gives the page navigator.requestMIDIAccess() backed by CoreMIDI, and navigator.share() for backup files.
(() => {
  const h = window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.native;
  if (!h) return;
  const post = m => h.postMessage(m);

  class Port extends EventTarget {
    constructor(p, type) { super(); this.id = String(p.id); this.name = p.name; this.manufacturer = ''; this.version = '';
      this.type = type; this.state = 'connected'; this.connection = 'open'; this._h = null; }
    open() { return Promise.resolve(this); }
    close() { return Promise.resolve(this); }
  }
  class Input extends Port {
    constructor(p) { super(p, 'input'); }
    get onmidimessage() { return this._h; }
    set onmidimessage(f) {   // same listener set both ways still fires once, like a browser
      if (this._h) this.removeEventListener('midimessage', this._h);
      this._h = typeof f === 'function' ? f : null;
      if (this._h) this.addEventListener('midimessage', this._h);
    }
  }
  class Output extends Port {
    constructor(p) { super(p, 'output'); }
    send(data, ts) {
      const delay = ts ? Math.max(0, ts - performance.now()) : 0;
      post({ type: 'send', port: +this.id, data: Array.from(data, x => x & 255), delay });
    }
    clear() {}
  }

  const access = new EventTarget();
  access.inputs = new Map(); access.outputs = new Map(); access.sysexEnabled = true; access.onstatechange = null;
  let gotPorts; const ready = new Promise(r => (gotPorts = r));

  window.__nativeMIDI = {
    ports(p) {
      const sync = (map, list, Kind) => {
        const seen = new Set();
        (list || []).forEach(x => { const k = String(x.id); seen.add(k); if (!map.has(k)) map.set(k, new Kind(x)); });
        [...map.keys()].forEach(k => { if (!seen.has(k)) { map.get(k).state = 'disconnected'; map.delete(k); } });
      };
      sync(access.inputs, p.inputs, Input); sync(access.outputs, p.outputs, Output);
      gotPorts();
      const ev = new Event('statechange');
      if (typeof access.onstatechange === 'function') access.onstatechange(ev);
      access.dispatchEvent(ev);
    },
    message(id, msgs) {
      const input = access.inputs.get(String(id));
      if (!input) return;
      msgs.forEach(m => { const e = new Event('midimessage'); Object.defineProperty(e, 'data', { value: new Uint8Array(m) }); input.dispatchEvent(e); });
    },
    access
  };

  navigator.requestMIDIAccess = () => { post({ type: 'list' }); return ready.then(() => access); };

  // "Connect piano" with no piano found opens Apple's Bluetooth MIDI screen.
  document.addEventListener('click', e => {
    if (e.target && e.target.closest && e.target.closest('#btnMidi') && access.inputs.size === 0) post({ type: 'pair' });
  }, true);

  // Backup files go to the iPad's share sheet (Save to Files, iCloud Drive…).
  navigator.canShare = d => !!(d && d.files && d.files.length);
  navigator.share = async d => {
    const f = d && d.files && d.files[0];
    if (!f) throw new DOMException('Nothing to share', 'AbortError');
    post({ type: 'share', name: f.name, text: await f.text() });
  };

})();
