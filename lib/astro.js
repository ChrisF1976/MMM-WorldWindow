/* Sun and moon position (low-precision formulas, good to well under a degree for the sun). */
(function (root) {
  const R = Math.PI / 180;
  const days = (ms) => ms / 86400000 - 10957.5; // days since J2000
  const OBL = 23.4397 * R;

  function horizontal(ra, dec, d, lat, lon) {
    const H = (280.16 + 360.9856235 * d + lon) * R - ra;
    const p = lat * R;
    const alt = Math.asin(Math.sin(p) * Math.sin(dec) + Math.cos(p) * Math.cos(dec) * Math.cos(H));
    const az = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(p) - Math.tan(dec) * Math.cos(p));
    return { alt: alt / R, az: (az / R + 180 + 360) % 360 }; // azimuth: 0 = north, 90 = east
  }
  function equatorial(l, b) {
    return {
      ra: Math.atan2(Math.sin(l) * Math.cos(OBL) - Math.tan(b) * Math.sin(OBL), Math.cos(l)),
      dec: Math.asin(Math.sin(b) * Math.cos(OBL) + Math.cos(b) * Math.sin(OBL) * Math.sin(l))
    };
  }
  function sunLongitude(d) {
    const M = (357.5291 + 0.98560028 * d) * R;
    return M + (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 102.9372 + 180) * R;
  }
  function sun(ms, lat, lon) {
    const d = days(ms);
    const e = equatorial(sunLongitude(d), 0);
    return Object.assign(horizontal(e.ra, e.dec, d, lat, lon), { dec: e.dec / R });
  }
  function moon(ms, lat, lon) {
    const d = days(ms);
    const M = (134.963 + 13.064993 * d) * R;
    const F = (93.272 + 13.22935 * d) * R;
    const l = (218.316 + 13.176396 * d) * R + 6.289 * R * Math.sin(M);
    const e = equatorial(l, 5.128 * R * Math.sin(F));
    const age = (((l - sunLongitude(d)) / (2 * Math.PI)) % 1 + 1) % 1; // 0 new, 0.5 full
    return Object.assign(horizontal(e.ra, e.dec, d, lat, lon), { phase: age });
  }
  const api = { sun, moon };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.WorldWindowAstro = api;
})(typeof window !== "undefined" ? window : globalThis);
