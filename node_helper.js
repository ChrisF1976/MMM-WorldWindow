const NodeHelper = require("node_helper");
const Log = require("logger");

module.exports = NodeHelper.create({
  async socketNotificationReceived(notification, p) {
    if (notification !== "WORLDWINDOW_GET") return;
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
