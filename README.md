# MMM-WorldWindow

A window in your [MagicMirror²](https://magicmirror.builders/) that looks out on another place in the world. Every day it opens somewhere else: Tromsø, Mount Fuji, the Serengeti, Rio...

The scene is drawn live, not played from a video or webcam:

- **Real sun and moon** – positions and moon phase are calculated for the place and the current moment, so you see its dawn, sunset and night
- **Real weather** – clouds, rain, snow, fog and thunderstorms from [Open-Meteo](https://open-meteo.com/) (no API key, free for non-commercial use)
- **16 hand-drawn places** – with lit windows at night, reflections in the water and a clock on Big Ben that shows London time

Open `demo.html` in a browser to try all places, times and weather without a mirror.

## Screenshot

All 16 places at sunset:

![MMM-WorldWindow](./MMM-WorldWindow.png)

## Installation

```bash
cd ~/MagicMirror/modules
git clone https://github.com/ChrisF1976/MMM-WorldWindow.git
```

There are no dependencies to install. Node 18 or newer is required.

```js
{
  module: "MMM-WorldWindow",
  position: "middle_center",
  config: {
    width: 420,
    height: 520
  }
}
```

## Options

| Option | Default | Description |
|---|---|---|
| `width`, `height` | `420`, `520` | Size in pixels |
| `frame` | `"window"` | `"window"`, `"simple"` or `"soft"` (fades into the mirror) |
| `changeEvery` | `"day"` | `"day"`, or a number of minutes |
| `place` | `null` | Stay at one place, e.g. `"fuji"` |
| `places` | `null` | Only use these places, e.g. `["paris", "rio"]` |
| `customPlaces` | `[]` | Your own places, see below |
| `showCaption` | `true` | Name, local time, temperature and weather |
| `weatherInterval` | `1200000` | Weather refresh in ms, at least 5 minutes |
| `fps` | `20` | Lower it if your Raspberry Pi gets warm |
| `animationSpeed` | `1500` | Fade time in ms when the place changes |

Language (German or English), 12/24 h and °C/°F follow your MagicMirror settings.

**Places:** `paris`, `fuji`, `serengeti`, `newyork`, `tromso`, `giza`, `maldives`, `london`, `uluru`, `sanfrancisco`, `zermatt`, `agra`, `rio`, `sahara`, `sydney`, `singapore`

### Your own places

```js
customPlaces: [
  { id: "lisbon", name: "Lisbon", lat: 38.72, lon: -9.14, tz: "Europe/Lisbon", scene: "coast" }
]
```

`scene` can be `city`, `mountains`, `coast`, `countryside`, or the id of any built-in place.

## Good to know

- The view is stylised: it always faces the side where the sun culminates, whatever direction the landmark really faces.
- The northern lights in Tromsø appear on every clear night. They are not based on a forecast.
