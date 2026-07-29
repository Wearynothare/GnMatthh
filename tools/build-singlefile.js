#!/usr/bin/env node
// Generates singlefile.html from index.html by inlining style.css and script.js.
// Run `node tools/build-singlefile.js` after changing any of those files, or
// `node tools/build-singlefile.js --check` to verify singlefile.html is up to date.
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const output = path.join(root, "singlefile.html");
const read = (name) => fs.readFileSync(path.join(root, name), "utf8");
const indent = (text, spaces) => text.trimEnd().split("\n").map(line => (line ? " ".repeat(spaces) + line : line)).join("\n");

// A closing tag inside a literal would terminate the inline block early.
const guard = (name, text) => {
    if (/<\/(script|style)/i.test(text)) {
        throw new Error(`${name} contains a closing script/style tag and cannot be inlined`);
    }
    return text;
};

function build() {
    let html = read("index.html");

    html = html.replace(
        /^[ \t]*<link rel="stylesheet" href="style\.css">[ \t]*$/m,
        () => `    <style>\n${indent(guard("style.css", read("style.css")), 8)}\n    </style>`
    );

    // Inline scripts ignore `defer`, so they move to the end of <body> to keep running after the DOM is parsed.
    const scripts = ["script.js"];
    for (const script of scripts) {
        const pattern = new RegExp(`^[ \\t]*<script src="${script.replace(".", "\\.")}" defer></script>\\n`, "m");
        if (!pattern.test(html)) {
            throw new Error(`could not find the <script> tag for ${script} in index.html`);
        }
        html = html.replace(pattern, "");
    }

    const inlined = scripts.map(script => `    <script>\n${indent(guard(script, read(script)), 8)}\n    </script>\n`).join("");
    return html.replace(/^<\/body>$/m, () => `${inlined}</body>`);
}

const html = build();
if (process.argv.includes("--check")) {
    const current = fs.existsSync(output) ? fs.readFileSync(output, "utf8") : "";
    if (current !== html) {
        console.error("singlefile.html is out of date, run `node tools/build-singlefile.js`");
        process.exit(1);
    }
    console.log("singlefile.html is up to date");
} else {
    fs.writeFileSync(output, html);
    console.log("wrote singlefile.html");
}
