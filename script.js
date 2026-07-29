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
const DATA_SEPARATOR = "\n\n|\n\n";
const THEME_KEY = "gn-math:theme";
const IFRAME_SANDBOX = "allow-scripts allow-same-origin allow-forms allow-modals allow-popups allow-pointer-lock allow-downloads";
let zones = [];
let popularityData = {};
let currentZone = null;
let zoneFrame = null;

function resolveURL(value) {
    return value.replace("{COVER_URL}", coverURL).replace("{HTML_URL}", htmlURL);
}

async function listZones() {
    try {
        const response = await fetch(zonesURL);
        if (!response.ok) {
            throw new Error(`${response.status} ${response.statusText}`);
        }
        const json = await response.json();
        if (!Array.isArray(json)) {
            throw new Error("zones.json is not a list of zones");
        }
        zones = json;
        await fetchPopularity();
        sortZones();
        const id = new URLSearchParams(window.location.search).get('id');
        if (id) {
            const zone = zones.find(zone => String(zone.id) === id);
            if (zone) {
                openZone(zone);
            }
        }
    } catch (error) {
        container.textContent = `Error loading zones: ${error}`;
    }
}

async function fetchPopularity() {
    try {
        const response = await fetch("https://data.jsdelivr.com/v1/stats/packages/gh/gn-math/html@main/files?period=year");
        const data = await response.json();
        data.forEach(file => {
            const idMatch = file.name.match(/\/(\d+)\.html$/);
            if (idMatch) {
                popularityData[parseInt(idMatch[1], 10)] = file.hits.total;
            }
        });
    } catch (error) {
        console.error("Failed to load popularity data", error);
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
        const img = document.createElement("img");
        img.src = resolveURL(file.cover);
        img.alt = "";
        img.loading = "lazy";
        zoneItem.appendChild(img);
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

function openZone(file) {
    if (file.url.startsWith("http")) {
        window.location.href = file.url;
        return;
    }
    fetch(resolveURL(file.url)).then(response => {
        if (!response.ok) {
            throw new Error(`${response.status} ${response.statusText}`);
        }
        return response.text();
    }).then(html => {
        if (zoneFrame) {
            zoneFrame.remove();
        }
        zoneFrame = document.createElement("iframe");
        zoneFrame.id = "zoneFrame";
        zoneFrame.title = file.name;
        zoneFrame.allow = "fullscreen; autoplay; gamepad";
        zoneFrame.setAttribute("sandbox", IFRAME_SANDBOX);
        zoneFrame.srcdoc = html;
        zoneViewer.appendChild(zoneFrame);
        currentZone = file;
        zoneName.textContent = file.name;
        zoneId.textContent = file.id;
        zoneViewer.style.display = "flex";
    }).catch(error => alert("Failed to load zone: " + error));
}

function aboutBlank() {
    if (!currentZone) return;
    const newWindow = window.open("about:blank", "_blank");
    if (!newWindow) {
        alert("Failed to open a new tab, check your popup blocker.");
        return;
    }
    fetch(resolveURL(currentZone.url)).then(response => response.text()).then(html => {
        newWindow.document.open();
        newWindow.document.write(html);
        newWindow.document.close();
    }).catch(error => {
        newWindow.close();
        alert("Failed to load zone: " + error);
    });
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
    if (request) {
        request.call(zoneFrame);
    }
}

function saveData() {
    const data = JSON.stringify({ ...localStorage }) + DATA_SEPARATOR + document.cookie;
    const url = URL.createObjectURL(new Blob([data], {
        type: "text/plain"
    }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${Date.now()}.data`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
}

function loadData(event) {
    const file = event.target.files[0];
    // Allows re-importing the same file twice in a row.
    event.target.value = "";
    if (!file) return;
    const reader = new FileReader();
    reader.onerror = () => alert("Failed to read the file.");
    reader.onload = function (e) {
        const [localStorageData, cookieData] = e.target.result.split(DATA_SEPARATOR);
        let parsedData;
        try {
            parsedData = JSON.parse(localStorageData);
        } catch (error) {
            console.error(error);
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
            cookieData.split("; ").filter(Boolean).forEach(cookie => {
                document.cookie = `${cookie}; path=/`;
            });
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
document.getElementById('aboutBlankButton').addEventListener('click', aboutBlank);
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
