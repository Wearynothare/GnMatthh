# GnMatthh

A static zone launcher based on [gn-math](https://github.com/gn-math). Zone metadata, covers and
zone HTML are fetched at runtime from the `gn-math` jsDelivr CDN packages.

## Layout

| File | Purpose |
| --- | --- |
| `index.html` | Page markup |
| `style.css` | Styles |
| `script.js` | Zone listing, search, sorting, viewer, data import/export |
| `singlefile.html` | Generated single-file build of everything above |
| `tools/build-singlefile.js` | Generator for `singlefile.html` |

## Development

Serve the directory over HTTP (opening `index.html` from `file://` breaks `fetch`):

```bash
python3 -m http.server 8000
```

`singlefile.html` is generated — never edit it by hand. After changing `index.html`, `style.css`
or `script.js`, regenerate it:

```bash
node tools/build-singlefile.js
```

CI runs `node tools/build-singlefile.js --check` to make sure the generated file matches the
sources. Note that `singlefile.html` still loads the zone data from the CDN, so it is not usable
offline.

## Security

Zone HTML is third-party content, so it is only fetched from `cdn.jsdelivr.net`, rendered in a
sandboxed iframe (no `allow-same-origin`, so it cannot reach this page's storage or DOM) and
constrained by the Content-Security-Policy in `index.html`. Zone URLs that are not `https:` are
rejected. The upstream advertising and anti-adblock payloads are intentionally not vendored here.
