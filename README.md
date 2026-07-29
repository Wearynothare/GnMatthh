# gn-math

Static site sources, previously shipped only as `Mathwork.zip`.

| File | Purpose |
| --- | --- |
| `index.html` | Page markup, the only hand-edited entry point |
| `style.css` | Styles |
| `script.js` | Zone listing, viewer and save/load logic |
| `adblock-detect.js` | Obfuscated ad-block detector loaded in `<head>` |
| `singlefile.html` | Generated standalone build with everything inlined |

## Build

`singlefile.html` is generated — never edit it by hand. After changing any source file:

```sh
node build.js
```

To verify it is in sync (useful in CI):

```sh
node build.js --check
```
