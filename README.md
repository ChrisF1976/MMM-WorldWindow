# MMM-WorldWindow

A window in your [MagicMirror²](https://magicmirror.builders/) that looks out on another place in the world. Every day it opens somewhere else: Tromsø, Mount Fuji, the Serengeti, Rio...

There are two views:

- **`webcam`** (default) – a current still from a live webcam, renewed every 10 minutes. 20 views from Lake Garda to the North Sea work out of the box, without an API key, thanks to [foto-webcam.eu](https://www.foto-webcam.eu/). With a free Windy key, places around the world join in.
- **`drawn`** – 16 painted places with the real sun, moon and weather of the moment. Open `demo.html` in a browser to try them.

Local time and weather ([Open-Meteo](https://open-meteo.com/), no key, free for non-commercial use) are shown below the picture.

## Screenshots

Webcam view (picture: [www.foto-webcam.eu](https://www.foto-webcam.eu/webcam/innsbruck/)):

![Webcam view](./MMM-WorldWindow-webcam.png)

Drawn view, all 16 places at sunset:

![Drawn view](./MMM-WorldWindow.png)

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
    view: "webcam"
  }
}
```

## Options

| Option | Default | Description |
|---|---|---|
| `view` | `"webcam"` | `"webcam"` or `"drawn"` |
| `width` | `null` | Width in pixels. Default: 720 for webcams, 420 for drawn places |
| `height` | `520` | Drawn places only, webcams are always 16:9 |
| `frame` | `"window"` | `"window"`, `"simple"` or, for drawn places, `"soft"` (fades into the mirror) |
| `windyKey` | `""` | Key for the [Windy Webcams API](https://api.windy.com/webcams), see below |
| `windyRadius` | `15` | Search radius around a place in km |
| `webcamInterval` | `600000` | Webcam refresh in ms, at least 5 minutes |
| `webcamMaxAge` | `10800000` | Older pictures count as failed and the next place is shown |
| `changeEvery` | `"day"` | `"day"`, or a number of minutes |
| `place` | `null` | Stay at one place, e.g. `"fuji"` |
| `places` | `null` | Only use these places, e.g. `["paris", "rio"]` |
| `customPlaces` | `[]` | Your own places, see below |
| `showCaption` | `true` | Name, local time, temperature and weather |
| `weatherInterval` | `1200000` | Weather refresh in ms, at least 5 minutes |
| `fps` | `20` | Lower it if your Raspberry Pi gets warm |
| `animationSpeed` | `1500` | Fade time in ms when the place changes |

Language (German or English), 12/24 h and °C/°F follow your MagicMirror settings.

**Webcams:** `zugspitze`, `malcesine`, `norderney`, `konkordiahuette`, `wien`, `dreizinnenblick`, `flensburg`, `eibsee-nord`, `brunnen`, `freiwandeck`, `husum-hafenklappbruecke`, `innsbruck`, `windbeutelbaron`, `meran`, `simonyhuette`, `feldberg-ts`, `herzogstand`, `koerbersee`, `tegelberg`, `salzburg`

**World (Windy key or drawn view):** `paris`, `fuji`, `serengeti`, `newyork`, `tromso`, `giza`, `maldives`, `london`, `uluru`, `sanfrancisco`, `zermatt`, `agra`, `rio`, `sahara`, `sydney`, `singapore`

### Places around the world with Windy

Create a free key at [api.windy.com](https://api.windy.com/keys) and set `windyKey`. For each place the module shows the most viewed webcam nearby. The free tier only delivers small pictures; they are not enlarged.

### Your own places

```js
customPlaces: [
  { id: "lisbon", name: "Lisbon", lat: 38.72, lon: -9.14, tz: "Europe/Lisbon", scene: "coast" }
]
```

For the webcam view, add `cam` with the name of any [foto-webcam.eu](https://www.foto-webcam.eu/) camera, as in its URL:

```js
{ id: "ortler", name: "Ortler", lat: 46.56, lon: 10.55, tz: "Europe/Rome", cam: "chavalatsch" }
```

For the drawn view, `scene` can be `city`, `mountains`, `coast`, `countryside`, or the id of any built-in place.

## Good to know

- Webcam pictures belong to their operators. The sources allow embedding only if the picture is complete, not enlarged or covered, linked and credited, so please keep it that way.
- Mountain views without any lights are passed over at night.
- The drawn view is stylised: it always faces the side where the sun culminates, whatever direction the landmark really faces.
- The northern lights in Tromsø appear on every clear night. They are not based on a forecast.
