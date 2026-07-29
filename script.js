const container = document.getElementById('container');
const zoneViewer = document.getElementById('zoneViewer');
const searchBar = document.getElementById('searchBar');
const sortOptions = document.getElementById('sortOptions');
const zoneCount = document.getElementById('zoneCount');
const zoneName = document.getElementById('zoneName');
const zoneId = document.getElementById('zoneId');
const fileInput = document.getElementById('file');
const darkModeToggle = document.getElementById('darkModeToggle');
// https://www.jsdelivr.com/tools/purge
const zonesURL = "https://cdn.jsdelivr.net/gh/gn-math/assets@main/zones.json";
const coverURL = "https://cdn.jsdelivr.net/gh/gn-math/covers@main";
const htmlURL = "https://cdn.jsdelivr.net/gh/gn-math/html@main";
const popularityURL = "https://data.jsdelivr.com/v1/stats/packages/gh/gn-math/html@main/files?period=year";
const allowedHosts = ["cdn.jsdelivr.net"];
const DATA_SEPARATOR = "\n\n|\n\n";
const THEME_KEY = "gn-math:theme";
const IFRAME_SANDBOX = "allow-scripts allow-forms allow-modals allow-popups allow-pointer-lock allow-orientation-lock allow-downloads";
let zones = [];
let popularityData = {};
let currentZone = null;
let zoneFrame = null;

function describeError(error) {
    return error instanceof Error ? error.message : String(error);
}

// Returns null for anything that is not a plain https URL, so a hostile
// zones.json cannot smuggle in javascript:, data: or http: targets.
function resolveURL(value) {
    if (typeof value !== "string") return null;
    const expanded = value.replace("{COVER_URL}", coverURL).replace("{HTML_URL}", htmlURL);
    let url;
    try {
        url = new URL(expanded, window.location.href);
    } catch (error) {
        return null;
    }
    return url.protocol === "https:" ? url : null;
}

function isTrusted(url) {
    return allowedHosts.includes(url.hostname);
}

// Rejects on network failures *and* on HTTP error statuses, which fetch() resolves normally.
async function fetchOk(url) {
    const response = await fetch(url);
    if (!response.ok) {
        throw new Error(`${response.status} ${response.statusText} for ${url}`);
    }
    return response;
}

async function listZones() {
    try {
        const response = await fetchOk(zonesURL);
        const json = await response.json();
        if (!Array.isArray(json)) {
            throw new Error("zones.json is not a list of zones");
        }
        zones = json;
    } catch (error) {
        console.error("Failed to load zones", error);
        container.textContent = `Error loading zones: ${describeError(error)}`;
        return;
    }
    await fetchPopularity();
    sortZones();
    const id = new URLSearchParams(window.location.search).get('id');
    if (id) {
        const zone = zones.find(zone => String(zone.id) === id);
        if (zone) {
            openZone(zone);
        } else {
            alert(`No zone with id ${id}.`);
        }
    }
}

async function fetchPopularity() {
    try {
        const response = await fetchOk(popularityURL);
        const data = await response.json();
        if (!Array.isArray(data)) {
            throw new Error("popularity stats are not a list of files");
        }
        data.forEach(file => {
            const idMatch = file.name.match(/\/(\d+)\.html$/);
            if (idMatch && file.hits) {
                popularityData[parseInt(idMatch[1], 10)] = file.hits.total;
            }
        });
    } catch (error) {
        // Popularity is optional: keep the zone list usable, but sorting by
        // popularity falls back to the order zones.json came in.
        console.warn("Failed to load popularity stats, sorting by popularity is unavailable", error);
        popularityData = {};
    }
}

function sortZones() {
    const sortBy = sortOptions.value;
    if (sortBy === 'name') {
        zones.sort((a, b) => a.name.localeCompare(b.name));
    } else if (sortBy === 'id') {
        zones.sort((a, b) => a.id - b.id);
    } else if (sortBy === 'popular') {
        zones.sort((a, b) => (popularityData[b.id] || 0) - (popularityData[a.id] || 0));
    }
    // Pinned entries (id -1) always stay on top, keeping the sort above stable.
    zones = [...zones.filter(zone => zone.id === -1), ...zones.filter(zone => zone.id !== -1)];
    filterZones();
}

function displayZones(visibleZones) {
    container.textContent = "";
    visibleZones.forEach(file => {
        const zoneItem = document.createElement("div");
        zoneItem.className = "zone-item";
        zoneItem.onclick = () => openZone(file);
        const cover = resolveURL(file.cover);
        if (cover && isTrusted(cover)) {
            const img = document.createElement("img");
            img.src = cover.href;
            img.alt = "";
            img.loading = "lazy";
            img.referrerPolicy = "no-referrer";
            img.onerror = () => {
                console.warn(`Failed to load cover for zone ${file.id}`);
                img.remove();
            };
            zoneItem.appendChild(img);
        }
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = file.name;
        button.onclick = (event) => {
            event.stopPropagation();
            openZone(file);
        };
        zoneItem.appendChild(button);
        container.appendChild(zoneItem);
    });
    if (visibleZones.length === 0) {
        container.textContent = "No zones found.";
    }
    zoneCount.textContent = `Zones Loaded: ${visibleZones.length}`;
}

function filterZones() {
    const query = searchBar.value.trim().toLowerCase();
    displayZones(query ? zones.filter(zone => zone.name.toLowerCase().includes(query)) : zones);
}

async function openZone(file) {
    const url = resolveURL(file.url);
    if (!url) {
        alert("Zone has an unsupported or untrusted URL.");
        return;
    }
    if (!isTrusted(url)) {
        window.location.href = url.href;
        return;
    }
    try {
        const response = await fetchOk(url.href);
        const html = await response.text();
        if (zoneFrame) {
            zoneFrame.remove();
        }
        zoneFrame = document.createElement("iframe");
        zoneFrame.id = "zoneFrame";
        zoneFrame.title = file.name;
        zoneFrame.allow = "fullscreen; autoplay; gamepad";
        zoneFrame.setAttribute("sandbox", IFRAME_SANDBOX);
        zoneFrame.setAttribute("referrerpolicy", "no-referrer");
        zoneFrame.srcdoc = html;
        zoneViewer.appendChild(zoneFrame);
        currentZone = file;
        zoneName.textContent = file.name;
        zoneId.textContent = file.id;
        zoneViewer.style.display = "flex";
    } catch (error) {
        console.error(`Failed to open zone ${file.id}`, error);
        alert(`Failed to load zone: ${describeError(error)}`);
    }
}

function openInNewTab() {
    if (!currentZone) return;
    const url = resolveURL(currentZone.url);
    if (!url) {
        alert("Zone has an unsupported or untrusted URL.");
        return;
    }
    if (!window.open(url.href, "_blank", "noopener,noreferrer")) {
        alert("Failed to open a new tab, check your popup blocker.");
    }
}

function closeZone() {
    zoneViewer.style.display = "none";
    if (zoneFrame) {
        zoneFrame.remove();
        zoneFrame = null;
    }
    currentZone = null;
    zoneName.textContent = "";
    zoneId.textContent = "";
}

function fullscreenZone() {
    if (!zoneFrame) return;
    const request = zoneFrame.requestFullscreen || zoneFrame.mozRequestFullScreen || zoneFrame.webkitRequestFullscreen || zoneFrame.msRequestFullscreen;
    if (!request) {
        alert("Fullscreen is not supported by this browser.");
        return;
    }
    Promise.resolve(request.call(zoneFrame)).catch(error => {
        console.error("Failed to enter fullscreen", error);
        alert(`Failed to enter fullscreen: ${describeError(error)}`);
    });
}

function saveData() {
    let url;
    try {
        const data = JSON.stringify({ ...localStorage }) + DATA_SEPARATOR + document.cookie;
        url = URL.createObjectURL(new Blob([data], {
            type: "text/plain"
        }));
        const link = document.createElement("a");
        link.href = url;
        link.download = `${Date.now()}.data`;
        document.body.appendChild(link);
        link.click();
        link.remove();
    } catch (error) {
        console.error("Failed to save data", error);
        alert(`Failed to save data: ${describeError(error)}`);
    } finally {
        if (url) {
            URL.revokeObjectURL(url);
        }
    }
}

function restoreCookies(cookieData) {
    cookieData.split("; ").forEach(cookie => {
        const separator = cookie.indexOf("=");
        if (separator < 1) return;
        const name = cookie.slice(0, separator);
        const value = cookie.slice(separator + 1);
        if (!/^[\w.-]+$/.test(name) || /[;,\s]/.test(value)) return;
        document.cookie = `${name}=${value}; path=/; SameSite=Lax`;
    });
}

function loadData(event) {
    const input = event.target;
    const file = input.files[0];
    // Allows re-importing the same file twice in a row.
    input.value = "";
    if (!file) return;
    const reader = new FileReader();
    reader.onerror = () => {
        console.error("Failed to read data file", reader.error);
        alert(`Failed to read file: ${describeError(reader.error)}`);
    };
    reader.onload = function (e) {
        const [localStorageData, cookieData] = e.target.result.split(DATA_SEPARATOR);
        let parsedData;
        try {
            parsedData = JSON.parse(localStorageData);
        } catch (error) {
            console.error("Failed to load data", error);
            alert("Invalid data file.");
            return;
        }
        if (parsedData === null || typeof parsedData !== "object" || Array.isArray(parsedData)) {
            alert("Invalid data file.");
            return;
        }
        for (const [key, value] of Object.entries(parsedData)) {
            if (typeof value === "string") {
                localStorage.setItem(key, value);
            }
        }
        if (cookieData) {
            restoreCookies(cookieData);
        }
        alert("Data loaded");
    };
    reader.readAsText(file);
}

function setDarkMode(enabled) {
    document.body.classList.toggle('dark-mode', enabled);
    darkModeToggle.setAttribute('aria-pressed', String(enabled));
}

searchBar.addEventListener('input', filterZones);
sortOptions.addEventListener('change', sortZones);
fileInput.addEventListener('change', loadData);
document.getElementById('saveDataButton').addEventListener('click', saveData);
document.getElementById('loadDataButton').addEventListener('click', () => fileInput.click());
document.getElementById('closeZoneButton').addEventListener('click', closeZone);
document.getElementById('fullscreenZoneButton').addEventListener('click', fullscreenZone);
document.getElementById('aboutBlankButton').addEventListener('click', openInNewTab);
darkModeToggle.addEventListener('click', () => {
    const enabled = !document.body.classList.contains('dark-mode');
    setDarkMode(enabled);
    try {
        localStorage.setItem(THEME_KEY, enabled ? 'dark' : 'light');
    } catch (error) {
        console.error(error);
    }
});
document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && zoneViewer.style.display !== 'none' && zoneFrame) {
        closeZone();
    }
});

setDarkMode(localStorage.getItem(THEME_KEY) !== 'light');
listZones();
