const NodeHelper = require("node_helper");
const Log = require("logger");

module.exports = NodeHelper.create({
  socketNotificationReceived(notification, p) {
    if (notification === "WORLDWINDOW_GET") this.getWeather(p);
    if (notification === "WORLDWINDOW_CAM") this.getWebcam(p);
  },

  /* Finds the current still of a place. A webcam that stopped sending counts as a failure. */
  async getWebcam(p) {
    const reply = { instance: p.instance, id: p.place.id };
    try {
      const shot = p.place.cam ? await this.fotoWebcam(p) : await this.windy(p);
      const age = Date.now() - shot.time;
      if (!(age < p.maxAge)) throw new Error(`last picture is from ${new Date(shot.time).toISOString()}`);
      this.sendSocketNotification("WORLDWINDOW_SHOT", Object.assign(reply, shot));
    } catch (e) {
      Log.warn(`MMM-WorldWindow: no webcam picture for ${p.place.id}: ${e.message}`);
      this.sendSocketNotification("WORLDWINDOW_NO_SHOT", reply);
    }
  },

  async fotoWebcam({ place, width }) {
    const sizes = [150, 180, 240, 320, 400, 640, 720]; // the sizes that may be embedded
    const size = sizes.find((s) => s >= width) || 720;
    const link = `https://www.foto-webcam.eu/webcam/${encodeURIComponent(place.cam)}/`;
    const url = `${link}current/${size}.jpg`;
    const res = await fetch(url, { method: "HEAD", signal: AbortSignal.timeout(15000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const time = Date.parse(res.headers.get("last-modified"));
    return { url: `${url}?t=${time}`, link, time, source: "foto-webcam" };
  },

  /* Free Windy tier: small pictures, and their URLs are only valid for some minutes. */
  async windy({ place, windyKey, radius }) {
    const q = `nearby=${place.lat},${place.lon},${radius}&limit=20&include=images,urls`;
    const res = await fetch(`https://api.windy.com/webcams/api/v3/webcams?${q}`, {
      headers: { "x-windy-api-key": windyKey },
      signal: AbortSignal.timeout(15000)
    });
    if (!res.ok) throw new Error(`Windy HTTP ${res.status}`);
    const cams = ((await res.json()).webcams || [])
      .filter((c) => c.status === "active" && c.images && c.images.current && c.images.current.preview)
      .map((c) => ({ url: c.images.current.preview, link: (c.urls && c.urls.detail) || "https://www.windy.com/webcams", time: Date.parse(c.lastUpdatedOn), views: c.viewCount, title: c.title, source: "windy" }));
    if (!cams.length) throw new Error("Windy knows no active webcam nearby");
    const fresh = cams.filter((c) => Date.now() - c.time < 3600 * 1000);
    return (fresh.length ? fresh : cams).sort((a, b) => (fresh.length ? b.views - a.views : b.time - a.time))[0];
  },

  async getWeather(p) {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${p.lat}&longitude=${p.lon}&current=temperature_2m,weather_code,cloud_cover,wind_speed_10m`;
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const c = (await res.json()).current;
      this.sendSocketNotification("WORLDWINDOW_WEATHER", {
        instance: p.instance,
        id: p.id,
        weather: { temp: c.temperature_2m, code: c.weather_code, cloud: c.cloud_cover, wind: c.wind_speed_10m }
      });
    } catch (e) {
      Log.error(`MMM-WorldWindow: weather for ${p.id} failed: ${e.message}`);
    }
  }
});
