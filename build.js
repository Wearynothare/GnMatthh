// Generates singlefile.html by inlining every local stylesheet and script
// referenced by index.html. Run `node build.js` after editing the sources,
// or `node build.js --check` to verify singlefile.html is up to date.
const fs = require("fs");
const path = require("path");

const root = __dirname;
const entry = path.join(root, "index.html");
const output = path.join(root, "singlefile.html");

const isLocal = href => !/^(https?:)?\/\//.test(href);

function indent(code, spaces) {
    const pad = " ".repeat(spaces);
    return code.split("\n").map(line => (line.trim() === "" ? "" : pad + line)).join("\n");
}

function readSource(href) {
    return fs.readFileSync(path.join(root, href), "utf8").replace(/\n+$/, "");
}

function build() {
    return fs.readFileSync(entry, "utf8")
        .replace(/([ \t]*)<link rel="stylesheet" href="([^"]+)">/g, (match, pad, href) =>
            isLocal(href) ? `${pad}<style>\n${indent(readSource(href), pad.length + 4)}\n${pad}</style>` : match)
        .replace(/([ \t]*)<script src="([^"]+)"><\/script>/g, (match, pad, src) =>
            isLocal(src) ? `${pad}<script>\n${indent(readSource(src), pad.length + 4)}\n${pad}</script>` : match);
}

const html = build();
if (process.argv.includes("--check")) {
    const current = fs.existsSync(output) ? fs.readFileSync(output, "utf8") : "";
    if (current !== html) {
        console.error("singlefile.html is out of date, run `node build.js`");
        process.exit(1);
    }
    console.log("singlefile.html is up to date");
} else {
    fs.writeFileSync(output, html);
    console.log(`wrote ${path.relative(root, output)}`);
}
