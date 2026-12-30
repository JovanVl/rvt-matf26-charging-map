// The page doesn't know where the API is: it comes from the address, ?api=http://...
const API_URL = new URLSearchParams(location.search).get("api");
const SERBIA_CENTER = [44.0165, 21.0059];

const status = document.querySelector("#status");
const chargerList = document.querySelector("#charger-list");
const resultsEmpty = document.querySelector("#results-empty");
const resultsTitle = document.querySelector("#results-title");
const radiusInput = document.querySelector("#radius");
const radiusError = document.querySelector("#radius-error");
const verifiedOnlyInput = document.querySelector("#verified-only");
const minimumPointsInput = document.querySelector("#minimum-points");
const filterError = document.querySelector("#filter-error");

// The map of Serbia, with OpenStreetMap tiles. The markers go into one group, so they are easy to clear.
const map = L.map("map").setView(SERBIA_CENTER, 7);
L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
  attribution: "&copy; OpenStreetMap contributors",
}).addTo(map);
const markers = L.layerGroup().addTo(map);
const selectionLayer = L.layerGroup().addTo(map);

let selectedPosition = null;
let currentSearch = { type: "all", town: null };

const valueOrNA = (value) => (value === null || value === undefined || value === "" ? "N/A" : value);

const popupFor = (charger) => {
  const popup = document.createElement("div");
  const fields = [
    ["Naziv", charger.title],
    ["Adresa", charger.addressLine1],
    ["Grad", charger.townRaw],
    ["Poštanski broj", charger.postcode],
    ["Broj priključaka", charger.numberOfPoints],
    ["Verifikovan", charger.isRecentlyVerified === true ? "Da" : charger.isRecentlyVerified === false ? "Ne" : null],
    ["ID", charger.chargerId],
  ];

  for (const [label, value] of fields) {
    const row = document.createElement("p");
    const name = document.createElement("strong");
    name.textContent = `${label}: `;
    row.append(name, document.createTextNode(String(valueOrNA(value))));
    popup.append(row);
  }

  return popup;
};

const applyCurrentFilters = () => {
  const minimumPointsRaw = minimumPointsInput.value.trim();
  const minimumPoints = minimumPointsRaw === "" ? 0 : Number(minimumPointsRaw);

  if (!Number.isInteger(minimumPoints) || minimumPoints < 0) {
    filterError.textContent = "Broj priključaka mora biti ceo broj 0 ili veći.";
    return;
  }

  filterError.textContent = "";
  refreshCurrentSearch().catch((error) => {
    status.textContent = `Greška: ${error.message}. Detalji su u konzoli browsera.`;
  });
};

const showChargers = (data) => {
  renderChargers(data.chargers || []);
};

const renderChargers = (chargers) => {
  markers.clearLayers();
  chargerList.replaceChildren();
  resultsEmpty.hidden = true;

  const bounds = [];
  for (const charger of chargers) {
    const latitude = Number(charger.latitude);
    const longitude = Number(charger.longitude);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) continue;

    const position = [latitude, longitude];
    const marker = L.marker(position).bindPopup(popupFor(charger)).addTo(markers);
    bounds.push(position);

    const item = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.className = "charger-result";
    const distance = Number.isFinite(charger.distanceKm)
      ? ` - ${charger.distanceKm.toFixed(1)} km`
      : "";
    button.textContent = `${valueOrNA(charger.title)}${distance}`;
    button.addEventListener("click", () => {
      map.setView(position, Math.max(map.getZoom(), 14));
      marker.openPopup();
    });
    item.append(button);
    chargerList.append(item);
  }

  if (bounds.length === 0) {
    resultsEmpty.hidden = false;
  }
  if (bounds.length > 0) {
    map.fitBounds(bounds);
  }
  const chargerLabel = bounds.length === 1 ? "punjač" : "punjača";
  resultsTitle.textContent = `Rezultati pretrage [${bounds.length} ${chargerLabel}]:`;
};

const distanceKm = (first, second) => {
  return L.latLng(first).distanceTo(L.latLng(second)) / 1000;
};

const fetchAllChargers = async () => {
  if (!API_URL) {
    throw new Error("Nedostaje ?api=<URL iz npm run url>");
  }

  const url = new URL(`${API_URL}/chargers`);
  url.searchParams.set("all", "true");
  addFilterParameters(url);
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`API je vratio status ${response.status}`);
  }

  return (await response.json()).chargers || [];
};

const addFilterParameters = (url) => {
  url.searchParams.set(
    "verified",
    verifiedOnlyInput.checked ? "true" : "false",
  );
  url.searchParams.set(
    "minPoints",
    minimumPointsInput.value.trim() === "" ? "0" : minimumPointsInput.value.trim(),
  );
};

const updateSelection = () => {
  selectionLayer.clearLayers();
  if (!selectedPosition) return;

  const radiusKm = Number(radiusInput.value);
  L.circleMarker(selectedPosition, {
    radius: 7,
    color: "#ffffff",
    weight: 2,
    fillColor: "#c8102e",
    fillOpacity: 1,
  }).addTo(selectionLayer);
  L.circle(selectedPosition, {
    radius: radiusKm * 1000,
    color: "#0057b7",
    fillColor: "#0057b7",
    fillOpacity: 0.12,
  }).addTo(selectionLayer);
};

const loadNearbyChargers = async () => {
  if (!selectedPosition) return;

  const radiusKm = Number(radiusInput.value);
  const url = new URL(`${API_URL}/chargers`);
  url.searchParams.set("lat", String(selectedPosition[0]));
  url.searchParams.set("lon", String(selectedPosition[1]));
  url.searchParams.set("radius", String(radiusKm));
  addFilterParameters(url);

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`API je vratio status ${response.status}`);
  }

  showChargers(await response.json());
};

const loadChargers = async (town) => {
  selectedPosition = null;
  selectionLayer.clearLayers();
  currentSearch = { type: "town", town };

  if (!API_URL) {
    throw new Error("Nedostaje ?api=<URL iz npm run url>");
  }

  const url = new URL(`${API_URL}/chargers`);
  url.searchParams.set("town", town);
  addFilterParameters(url);
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`API je vratio status ${response.status}`);
  }

  showChargers(await response.json());
};

const loadAllChargers = async () => {
  selectedPosition = null;
  selectionLayer.clearLayers();
  currentSearch = { type: "all", town: null };
  showChargers({ chargers: await fetchAllChargers() });
};

const refreshCurrentSearch = async () => {
  if (currentSearch.type === "town") {
    await loadChargers(currentSearch.town);
  } else if (currentSearch.type === "nearby") {
    await loadNearbyChargers();
  } else {
    await loadAllChargers();
  }
};

const getValidRadius = () => {
  const rawValue = radiusInput.value.trim();
  if (rawValue === "") {
    radiusError.textContent = "Unesite broj kilometara.";
    return null;
  }

  const radiusKm = Number(rawValue);
  if (!Number.isFinite(radiusKm) || radiusKm < 0 || radiusKm > 100) {
    radiusError.textContent = "Poluprečnik mora biti između 0 i 100 km.";
    return null;
  }

  radiusError.textContent = "";
  return radiusKm;
};

const applyRadius = () => {
  const radiusKm = getValidRadius();
  if (radiusKm === null) return;

  radiusInput.value = String(radiusKm);
  if (selectedPosition) {
    currentSearch = { type: "nearby", town: null };
  }
  updateSelection();
  loadNearbyChargers().catch((error) => {
    status.textContent = `Greška: ${error.message}. Detalji su u konzoli browsera.`;
  });
};

document.querySelector("#search").addEventListener("submit", (event) => {
  event.preventDefault();
  loadChargers(document.querySelector("#town").value).catch((error) => {
    status.textContent = `Greška: ${error.message}. Detalji su u konzoli browsera.`;
  });
});

document.querySelector("#show-all").addEventListener("click", () => {
  loadAllChargers().catch((error) => {
    status.textContent = `Greška: ${error.message}. Detalji su u konzoli browsera.`;
  });
});

document.querySelector("#apply-filters").addEventListener("click", applyCurrentFilters);

document.querySelector("#reset-filters").addEventListener("click", () => {
  verifiedOnlyInput.checked = false;
  minimumPointsInput.value = "0";
  filterError.textContent = "";
  applyCurrentFilters();
});

map.on("click", ({ latlng }) => {
  selectedPosition = [latlng.lat, latlng.lng];
  currentSearch = { type: "nearby", town: null };
  applyRadius();
});

radiusInput.addEventListener("change", applyRadius);

document.querySelectorAll("[data-radius]").forEach((button) => {
  button.addEventListener("click", () => {
    radiusInput.value = button.dataset.radius;
    applyRadius();
  });
});

if (!API_URL) {
  status.textContent = "Dodaj ?api=<URL iz npm run url> na kraj adrese stranice.";
}
