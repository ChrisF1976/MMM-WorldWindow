/* Places and texts. "scene" names a painter in lib/scene.js. */
(function (root) {
  const P = (id, de, en, lat, lon, tz, scene) => ({ id, name: { de, en }, lat, lon, tz, scene: scene || id });
  const places = [
    P("paris", "Paris, Frankreich", "Paris, France", 48.858, 2.294, "Europe/Paris"),
    P("fuji", "Fuji, Japan", "Mount Fuji, Japan", 35.5, 138.76, "Asia/Tokyo"),
    P("serengeti", "Serengeti, Tansania", "Serengeti, Tanzania", -2.33, 34.83, "Africa/Dar_es_Salaam"),
    P("newyork", "New York, USA", "New York, USA", 40.748, -73.986, "America/New_York"),
    P("tromso", "Tromsø, Norwegen", "Tromsø, Norway", 69.65, 18.96, "Europe/Oslo"),
    P("giza", "Gizeh, Ägypten", "Giza, Egypt", 29.977, 31.132, "Africa/Cairo"),
    P("maldives", "Malediven", "Maldives", 4.175, 73.51, "Indian/Maldives"),
    P("london", "London, England", "London, England", 51.5, -0.124, "Europe/London"),
    P("uluru", "Uluru, Australien", "Uluru, Australia", -25.345, 131.036, "Australia/Darwin"),
    P("sanfrancisco", "San Francisco, USA", "San Francisco, USA", 37.82, -122.478, "America/Los_Angeles"),
    P("zermatt", "Zermatt, Schweiz", "Zermatt, Switzerland", 46.02, 7.749, "Europe/Zurich"),
    P("agra", "Agra, Indien", "Agra, India", 27.175, 78.042, "Asia/Kolkata"),
    P("rio", "Rio de Janeiro, Brasilien", "Rio de Janeiro, Brazil", -22.95, -43.18, "America/Sao_Paulo"),
    P("sahara", "Merzouga, Marokko", "Merzouga, Morocco", 31.1, -4.01, "Africa/Casablanca"),
    P("sydney", "Sydney, Australien", "Sydney, Australia", -33.857, 151.215, "Australia/Sydney"),
    P("singapore", "Singapur", "Singapore", 1.284, 103.86, "Asia/Singapore")
  ];
  const wmo = [
    // highest code of the range, German, English
    [0, "klar", "clear"], [1, "überwiegend klar", "mostly clear"], [2, "teils bewölkt", "partly cloudy"],
    [3, "bedeckt", "overcast"], [48, "Nebel", "fog"], [57, "Nieselregen", "drizzle"],
    [61, "leichter Regen", "light rain"], [63, "Regen", "rain"], [65, "starker Regen", "heavy rain"],
    [67, "gefrierender Regen", "freezing rain"], [71, "leichter Schneefall", "light snow"],
    [73, "Schneefall", "snow"], [77, "starker Schneefall", "heavy snow"], [82, "Regenschauer", "showers"],
    [86, "Schneeschauer", "snow showers"], [99, "Gewitter", "thunderstorm"]
  ];
  function weatherText(code, lang) {
    const row = wmo.find((r) => code <= r[0]);
    return row ? row[lang === "de" ? 1 : 2] : "";
  }
  /* Same slot => same place. Steps through the list so that no place repeats before all were shown. */
  function pick(list, slot) {
    const gcd = (a, b) => (b ? gcd(b, a % b) : a);
    let step = Math.max(1, Math.floor(list.length * 0.44));
    while (gcd(step, list.length) !== 1) step++;
    return list[(((slot * step) % list.length) + list.length) % list.length];
  }
  const api = { places, weatherText, pick };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.WorldWindowPlaces = api;
})(typeof window !== "undefined" ? window : globalThis);
