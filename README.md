# GnMatthh

A static zone launcher based on [gn-math](https://github.com/gn-math). Zone metadata, covers and
zone HTML are fetched at runtime from the `gn-math` jsDelivr CDN packages.

## Layout

| File | Purpose |
| --- | --- |
| `index.html` | Page markup |
| `style.css` | Styles |
| `script.js` | Zone listing, search, sorting, viewer, data import/export |
| `anti-adblock.js` | Third-party [`The-3Labs-Team/js-anti-adblock`](https://github.com/The-3Labs-Team/js-anti-adblock) bundle (obfuscated, vendored as-is) |
| `singlefile.html` | Generated single-file build of everything above |
| `tools/build-singlefile.js` | Generator for `singlefile.html` |

## Development

Serve the directory over HTTP (opening `index.html` from `file://` breaks `fetch`):

```bash
python3 -m http.server 8000
```

`singlefile.html` is generated — never edit it by hand. After changing `index.html`, `style.css`,
`script.js` or `anti-adblock.js`, regenerate it:

```bash
node tools/build-singlefile.js
```

Note that `singlefile.html` still loads the CDN zone data and the ad iframes, so it is not usable
offline.
