/* Live views from www.foto-webcam.eu. "cam" is the name in the webcam's URL.
   "dark" views have no lights and are passed over at night. */
(function (root) {
  const C = (cam, de, en, lat, lon, dark = false) => ({ id: cam, cam, name: { de, en: en || de }, lat, lon, tz: "Europe/Berlin", dark });
  const webcams = [
    C("zugspitze", "Zugspitze, Deutschland", "Zugspitze, Germany", 47.421, 10.985),
    C("malcesine", "Malcesine am Gardasee, Italien", "Malcesine, Lake Garda, Italy", 45.745, 10.8),
    C("norderney", "Norderney, Deutschland", "Norderney, Germany", 53.71, 7.143),
    C("konkordiahuette", "Aletschgletscher, Schweiz", "Aletsch Glacier, Switzerland", 46.5, 8.053, true),
    C("wien", "Wien, Österreich", "Vienna, Austria", 48.234, 16.411),
    C("dreizinnenblick", "Drei Zinnen, Italien", "Tre Cime di Lavaredo, Italy", 46.641, 12.231, true),
    C("flensburg", "Flensburg, Deutschland", "Flensburg, Germany", 54.781, 9.434),
    C("eibsee-nord", "Eibsee, Deutschland", "Eibsee, Germany", 47.446, 10.988),
    C("brunnen", "Vierwaldstättersee, Schweiz", "Lake Lucerne, Switzerland", 46.996, 8.599),
    C("freiwandeck", "Großglockner, Österreich", "Grossglockner, Austria", 47.078, 12.756, true),
    C("husum-hafenklappbruecke", "Husum, Deutschland", "Husum, Germany", 54.474, 9.046),
    C("innsbruck", "Innsbruck, Österreich", "Innsbruck, Austria", 47.306, 11.378),
    C("windbeutelbaron", "Watzmann, Deutschland", "Watzmann, Germany", 47.614, 13.018),
    C("meran", "Meran, Italien", "Merano, Italy", 46.662, 11.128),
    C("simonyhuette", "Dachstein, Österreich", "Dachstein, Austria", 47.501, 13.624, true),
    C("feldberg-ts", "Frankfurt vom Feldberg, Deutschland", "Frankfurt from the Feldberg, Germany", 50.232, 8.459),
    C("herzogstand", "Walchensee, Deutschland", "Walchensee, Germany", 47.607, 11.316),
    C("koerbersee", "Körbersee, Österreich", "Körbersee, Austria", 47.256, 10.116, true),
    C("tegelberg", "Füssen und Forggensee, Deutschland", "Füssen and Forggensee, Germany", 47.56, 10.779),
    C("salzburg", "Salzburg, Österreich", "Salzburg, Austria", 47.755, 12.85)
  ];
  if (typeof module !== "undefined" && module.exports) module.exports = { webcams };
  else root.WorldWindowWebcams = webcams;
})(typeof window !== "undefined" ? window : globalThis);
