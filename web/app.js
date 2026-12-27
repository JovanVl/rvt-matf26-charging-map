// The page doesn't know where the API is: it comes from the address, ?api=http://...
const API_URL = new URLSearchParams(location.search).get("api");
const SERBIA_CENTER = [44.0165, 21.0059];

const status = document.querySelector("#status");

// The map of Serbia, with OpenStreetMap tiles. The markers go into one group, so they are easy to clear.
const map = L.map("map").setView(SERBIA_CENTER, 7);
L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
  attribution: "&copy; OpenStreetMap contributors",
}).addTo(map);
const markers = L.layerGroup().addTo(map);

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

const showChargers = (data) => {
  markers.clearLayers();

  const bounds = [];
  for (const charger of data.chargers || []) {
    const latitude = Number(charger.latitude);
    const longitude = Number(charger.longitude);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) continue;

    const position = [latitude, longitude];
    L.marker(position).bindPopup(popupFor(charger)).addTo(markers);
    bounds.push(position);
  }

  if (bounds.length > 0) {
    map.fitBounds(bounds);
  }
  status.textContent = `Prikazano ${bounds.length} punjača`;
};

const loadChargers = async (town) => {
  if (!API_URL) {
    throw new Error("Nedostaje ?api=<URL iz npm run url>");
  }

  const url = new URL(`${API_URL}/chargers`);
  url.searchParams.set("town", town);
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`API je vratio status ${response.status}`);
  }

  showChargers(await response.json());
};

const loadAllChargers = async () => {
  if (!API_URL) {
    throw new Error("Nedostaje ?api=<URL iz npm run url>");
  }

  const url = new URL(`${API_URL}/chargers`);
  url.searchParams.set("all", "true");
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`API je vratio status ${response.status}`);
  }

  showChargers(await response.json());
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

if (!API_URL) {
  status.textContent = "Dodaj ?api=<URL iz npm run url> na kraj adrese stranice.";
}
