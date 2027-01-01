/* global Module, config, Log, WorldWindowAstro, WorldWindowWebcams, WorldWindowPlaces, WorldWindowScene */
Module.register("MMM-WorldWindow", {
  defaults: {
    view: "webcam", // "webcam" (live stills) | "drawn" (painted scenes)
    width: null, // default: 720 for webcams, 420 for drawn scenes
    height: 520, // drawn scenes only, webcams are always 16:9
    frame: "window", // "window" | "simple" | "soft" (drawn scenes only)
    windyKey: "", // free key from api.windy.com adds places around the world
    webcamInterval: 10 * 60 * 1000,
    webcamMaxAge: 3 * 3600 * 1000,
    windyRadius: 15, // km around a place
    changeEvery: "day", // "day" or a number of minutes
    place: null, // id of a place to stay there, e.g. "fuji"
    places: null, // list of ids to choose from
    customPlaces: [], // your own places, see README
    showCaption: true,
    weatherInterval: 20 * 60 * 1000,
    fps: 20,
    animationSpeed: 1500
  },
  requiresVersion: "2.15.0",

  getScripts() { return ["lib/astro.js", "lib/places.js", "lib/webcams.js", "lib/scene.js"].map((f) => this.file(f)); },
  getStyles() { return [this.file("MMM-WorldWindow.css")]; },

  start() {
    this.weather = {};
    this.live = this.config.view !== "drawn";
    this.config.width = this.config.width || (this.live ? 720 : 420);
    this.skip = 0; // how many places without a current picture were passed over
    const world = this.live && !this.config.windyKey ? [] : WorldWindowPlaces.places;
    const own = this.config.customPlaces.filter((p) => !this.live || p.cam || this.config.windyKey);
    const all = (this.live ? WorldWindowWebcams : []).concat(world, own);
    const ids = this.config.place ? [this.config.place] : this.config.places;
    this.list = ids ? all.filter((p) => ids.includes(p.id)) : all;
    if (!this.list.length) { Log.warn(`${this.name}: no matching place in config, using all places`); this.list = all; }
    this.current = this.pickPlace();
    this.requestWeather();
    if (this.live) {
      this.requestShot();
      setInterval(() => { this.skip = 0; this.requestShot(); }, Math.max(5 * 60 * 1000, this.config.webcamInterval));
    }
    setInterval(() => this.requestWeather(), 60 * 1000); // only fetches when due, so failures retry after a minute
    setInterval(() => this.tick(), 1000);
  },

  pickPlace() {
    const d = new Date(), n = Number(this.config.changeEvery);
    const slot = n > 0 ? Math.floor(d / (n * 60000)) : Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
    if (slot !== this.slot) { this.slot = slot; this.skip = 0; }
    const useful = (p) => !this.live || !p.dark || WorldWindowAstro.sun(Date.now(), p.lat, p.lon).alt > -5;
    const list = this.list.some(useful) ? this.list : null;
    for (let i = 0, left = this.skip; list && i < list.length * 2; i++) {
      const p = WorldWindowPlaces.pick(list, slot + i);
      if (useful(p) && left-- === 0) return p;
    }
    return WorldWindowPlaces.pick(this.list, slot);
  },

  requestShot() {
    const c = this.config;
    this.sendSocketNotification("WORLDWINDOW_CAM", {
      instance: this.identifier, place: this.current, windyKey: c.windyKey, radius: c.windyRadius, maxAge: c.webcamMaxAge,
      width: c.width * (window.devicePixelRatio || 1)
    });
  },

  /* Load the picture in the background, then fade it in. */
  showShot(shot) {
    const img = new Image();
    img.onload = () => {
      if (shot.id !== this.current.id || !this.pane) return;
      img.className = "ww-shot";
      img.style.maxWidth = `${img.naturalWidth}px`; // never enlarge
      this.pane.href = shot.link;
      const old = [...this.pane.children];
      this.pane.appendChild(img);
      requestAnimationFrame(() => requestAnimationFrame(() => { img.style.opacity = 1; }));
      setTimeout(() => old.forEach((o) => o.remove()), this.config.animationSpeed + 100);
      this.shot = shot;
      this.credit.innerHTML = shot.source === "windy"
        ? 'Webcams provided by <a href="https://www.windy.com/" target="_blank">windy.com</a> &mdash; <a href="https://www.windy.com/webcams/add" target="_blank">add a webcam</a>'
        : `© <a href="${shot.link}" target="_blank">www.foto-webcam.eu</a>`;
      this.box.style.opacity = 1;
      this.updateCaption();
    };
    img.onerror = () => this.noShot(shot.id);
    img.style.transition = `opacity ${this.config.animationSpeed}ms`;
    img.src = shot.url;
  },

  noShot(id) {
    if (id !== this.current.id) return;
    const shown = this.shot && this.shot.id === id && Date.now() - this.shot.time < this.config.webcamMaxAge;
    if (shown) return; // keep the last picture, try again at the next refresh
    if (this.skip < Math.min(5, this.list.length - 1)) { this.skip++; this.tick(); } else if (this.pane) {
      this.pane.replaceChildren(); this.credit.textContent = ""; this.shot = null;
      this.box.style.opacity = 1; this.updateCaption();
    }
  },

  requestWeather() {
    const { id, lat, lon } = this.current, known = this.weather[id];
    if (known && Date.now() - known.at < Math.max(5 * 60 * 1000, this.config.weatherInterval) - 5000) return;
    this.sendSocketNotification("WORLDWINDOW_GET", { instance: this.identifier, id, lat, lon });
  },

  socketNotificationReceived(notification, p) {
    if (p.instance !== this.identifier) return;
    if (notification === "WORLDWINDOW_WEATHER") this.weather[p.id] = Object.assign({ at: Date.now() }, p.weather);
    if (notification === "WORLDWINDOW_SHOT") this.showShot(p);
    if (notification === "WORLDWINDOW_NO_SHOT") this.noShot(p.id);
    if (this.scene && p.id === this.current.id) this.scene.setWeather(this.currentWeather());
    this.updateCaption();
  },

  currentWeather() { // values older than three hours are no longer "now"
    const w = this.weather[this.current.id];
    return w && Date.now() - w.at < 3 * 3600 * 1000 ? w : null;
  },

  tick() {
    const next = this.pickPlace();
    if (next.id !== this.current.id) {
      this.current = next;
      this.requestWeather();
      if (this.live) this.requestShot(); // the old view stays until the new picture has loaded
      else if (this.box) {
        this.box.style.opacity = 0;
        setTimeout(() => { this.applyPlace(); this.box.style.opacity = 1; }, this.config.animationSpeed);
      }
      return;
    }
    if (this.box && this.box.style.opacity !== "0") this.updateCaption();
  },

  applyPlace() {
    this.scene.setPlace(this.current);
    this.scene.setWeather(this.currentWeather());
    this.updateCaption();
  },

  updateCaption() {
    if (!this.caption) return;
    if (this.live && this.shot && this.shot.id !== this.current.id) return;
    const lang = (config.language || "en").startsWith("de") ? "de" : "en", p = this.current, w = this.currentWeather();
    if (this.live && !this.shot) {
      this.capName.textContent = ""; this.capInfo.textContent = lang === "de" ? "Kein aktuelles Webcam-Bild" : "No current webcam picture";
      return;
    }
    const name = typeof p.name === "string" ? p.name : p.name[lang];
    const parts = [new Intl.DateTimeFormat(lang, { timeZone: p.tz, hour: "2-digit", minute: "2-digit", hour12: config.timeFormat === 12 }).format(new Date())];
    if (w) {
      const f = config.units === "imperial";
      parts.push(`${Math.round(f ? w.temp * 1.8 + 32 : w.temp)}°`, WorldWindowPlaces.weatherText(w.code, lang));
    } else if (!this.live) parts.push(lang === "de" ? "kein Wetter verfügbar" : "no weather data");
    const text = parts.join(" · ");
    if (this.capName.textContent !== name) this.capName.textContent = name;
    if (this.capInfo.textContent !== text) this.capInfo.textContent = text;
  },

  getDom() {
    if (this.box) return this.box; // keep the running canvas
    const el = (tag, cls, parent) => { const e = document.createElement(tag); e.className = cls; if (parent) parent.appendChild(e); return e; };
    this.box = el("div", "ww");
    this.box.style.transition = `opacity ${this.config.animationSpeed}ms`;
    if (this.live) return this.liveDom(el);
    const pane = el("div", `ww-pane ww-${this.config.frame}`, this.box);
    pane.style.width = `${this.config.width}px`; pane.style.height = `${this.config.height}px`;
    const canvas = el("canvas", "ww-canvas", pane);
    if (this.config.showCaption) {
      this.caption = el("div", "ww-caption", this.box);
      this.capName = el("div", "ww-name bright", this.caption);
      this.capInfo = el("div", "ww-info", this.caption);
    }
    this.scene = new WorldWindowScene(canvas, this.config);
    this.applyPlace();
    this.scene.start();
    return this.box;
  },

  liveDom(el) {
    this.pane = el("a", `ww-live ww-live-${this.config.frame}`, this.box);
    this.pane.target = "_blank";
    this.pane.style.width = `${this.config.width}px`;
    this.credit = el("div", "ww-credit", this.box);
    if (this.config.showCaption) {
      this.caption = el("div", "ww-caption", this.box);
      this.capName = el("div", "ww-name bright", this.caption);
      this.capInfo = el("div", "ww-info", this.caption);
    }
    return this.box;
  },

  suspend() { if (this.scene) this.scene.stop(); },
  resume() { if (this.scene) this.scene.start(); }
});
