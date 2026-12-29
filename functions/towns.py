import unicodedata

CYRILLIC_TO_LATIN = {
    "а": "a", "б": "b", "в": "v", "г": "g", "д": "d", "ђ": "dj", "е": "e", "ж": "z",
    "з": "z", "и": "i", "ј": "j", "к": "k", "л": "l", "љ": "lj", "м": "m", "н": "n",
    "њ": "nj", "о": "o", "п": "p", "р": "r", "с": "s", "т": "t", "ћ": "c", "у": "u",
    "ф": "f", "х": "h", "ц": "c", "ч": "c", "џ": "dz", "ш": "s", "đ": "dj",
}

# Words OCM adds around a town name: "Novi Sad Municipality", "Градска општина Гроцка".
NOISE_WORDS = ("urban municipality", "municipality", "gradska opstina")

TOWN_ALIASES = {"belgrade": "beograd", "belgrad": "beograd"}

# Serbian postal codes 11000-11999 belong to the City of Belgrade.
POSTCODE_PREFIX = {
    "Beograd": "11",
    "Bor": "1921",
    "Čačak": "32",
    "Jagodina": "35",
    "Kikinda": "233",
    "Kragujevac": "34",
    "Kraljevo": "36",
    "Kruševac": "37",
    "Leskovac": "16",
    "Loznica": "153",
    "Niš": "18",
    "Novi Pazar": "363",
    "Novi Sad": "21",
    "Pančevo": "26",
    "Pirot": "183",
    "Požarevac": "12",
    "Priština": "38",
    "Prokuplje": "184",
    "Smederevo": "113",
    "Sombor": "25",
    "Sremska Mitrovica": "22",
    "Subotica": "24",
    "Šabac": "15",
    "Užice": "31",
    "Valjevo": "14",
    "Vranje": "17",
    "Vršac": "263",
    "Zaječar": "19",
    "Zrenjanin": "23",
}



def normalize_town(text):
    """'  Београд ', 'Belgrade', 'BEOGRAD' -> 'beograd'. Used both when writing and when searching."""
    text = (text or "").strip().lower()
    text = "".join(CYRILLIC_TO_LATIN.get(char, char) for char in text)
    text = unicodedata.normalize("NFKD", text)
    text = "".join(char for char in text if not unicodedata.combining(char))

    for noise_word in NOISE_WORDS:
        text = text.replace(noise_word, "")

    text = " ".join(text.split())
    return TOWN_ALIASES.get(text, text)


def town_from_address(address):
    """The town we store for a charger: OCM's town text, normalized."""
    town = normalize_town(address.get("Town"))
    if town:
        return town

    postcode = "".join(str(address.get("Postcode") or "").split())
    if not postcode:
        return ""

    for map_town, map_postcode in sorted(
        POSTCODE_PREFIX.items(),
        key=lambda item: len(item[1]),
        reverse=True,
    ):
        if postcode.startswith(map_postcode):
            return normalize_town(map_town)

    return normalize_town(postcode)
