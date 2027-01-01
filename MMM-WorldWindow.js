/* global Module, config, WorldWindowPlaces, WorldWindowScene */
Module.register("MMM-WorldWindow", {
  defaults: {
    width: 420,
    height: 520,
    frame: "window", // "window" | "simple" | "soft"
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

  getScripts() { return ["lib/astro.js", "lib/places.js", "lib/scene.js"].map((f) => this.file(f)); },
  getStyles() { return [this.file("MMM-WorldWindow.css")]; },

  start() {
    this.weather = {};
    const all = WorldWindowPlaces.places.concat(this.config.customPlaces);
    const ids = this.config.place ? [this.config.place] : this.config.places;
    this.list = ids ? all.filter((p) => ids.includes(p.id)) : all;
    if (!this.list.length) { Log.warn(`${this.name}: no matching place in config, using all places`); this.list = all; }
    this.current = this.pickPlace();
    this.requestWeather();
    setInterval(() => this.requestWeather(), 60 * 1000); // only fetches when due, so failures retry after a minute
    setInterval(() => this.tick(), 1000);
  },

  pickPlace() {
    const d = new Date(), n = Number(this.config.changeEvery);
    const slot = n > 0 ? Math.floor(d / (n * 60000)) : Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
    return WorldWindowPlaces.pick(this.list, slot);
  },

  requestWeather() {
    const { id, lat, lon } = this.current, known = this.weather[id];
    if (known && Date.now() - known.at < Math.max(5 * 60 * 1000, this.config.weatherInterval) - 5000) return;
    this.sendSocketNotification("WORLDWINDOW_GET", { instance: this.identifier, id, lat, lon });
  },

  socketNotificationReceived(notification, p) {
    if (p.instance !== this.identifier) return;
    if (notification === "WORLDWINDOW_WEATHER") this.weather[p.id] = Object.assign({ at: Date.now() }, p.weather);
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
      if (this.box) {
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
    const lang = (config.language || "en").startsWith("de") ? "de" : "en", p = this.current, w = this.currentWeather();
    const name = typeof p.name === "string" ? p.name : p.name[lang];
    const parts = [new Intl.DateTimeFormat(lang, { timeZone: p.tz, hour: "2-digit", minute: "2-digit", hour12: config.timeFormat === 12 }).format(new Date())];
    if (w) {
      const f = config.units === "imperial";
      parts.push(`${Math.round(f ? w.temp * 1.8 + 32 : w.temp)}°`, WorldWindowPlaces.weatherText(w.code, lang));
    } else parts.push(lang === "de" ? "kein Wetter verfügbar" : "no weather data");
    const text = parts.join(" · ");
    if (this.capName.textContent !== name) this.capName.textContent = name;
    if (this.capInfo.textContent !== text) this.capInfo.textContent = text;
  },

  getDom() {
    if (this.box) return this.box; // keep the running canvas
    const el = (tag, cls, parent) => { const e = document.createElement(tag); e.className = cls; if (parent) parent.appendChild(e); return e; };
    this.box = el("div", "ww");
    this.box.style.transition = `opacity ${this.config.animationSpeed}ms`;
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

  suspend() { if (this.scene) this.scene.stop(); },
  resume() { if (this.scene) this.scene.start(); }
});
