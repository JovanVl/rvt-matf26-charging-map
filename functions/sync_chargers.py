import json
import os
import urllib.parse
import urllib.request
from decimal import Decimal

from functions.db import table
from functions.towns import normalize_town, town_from_address

OCM_URL = "https://api.openchargemap.io/v3/poi"


def fetch_chargers():
    """Downloads every charger in Serbia from Open Charge Map, as a list of dicts."""
    params = {
        "key": os.environ["OCM_API_KEY"],
        "countrycode": "RS",
        "maxresults": 10000,
        "compact": "true",
        "verbose": "false",
    }
    url = f"{OCM_URL}?{urllib.parse.urlencode(params)}"
    request = urllib.request.Request(
        url,
        headers={"User-Agent": "ev-chargers-matf/1.0"},
    )

    with urllib.request.urlopen(request) as response:
        return json.load(response)


def to_item(charger):
    """One OCM charger (see docs/ocm-primer.json) -> one item for our DynamoDB table."""
    address = charger.get("AddressInfo") or {}

    def decimal_or_none(value):
        return Decimal(str(value)) if value is not None else None

    return {
        "chargerId": str(charger["ID"]),
        "town": town_from_address(address),
        "townRaw": normalize_town(address.get("Town")),
        "title": address.get("Title"),
        "addressLine1": address.get("AddressLine1"),
        "postcode": address.get("Postcode"),
        "latitude": decimal_or_none(address.get("Latitude")),
        "longitude": decimal_or_none(address.get("Longitude")),
        "numberOfPoints": decimal_or_none(charger.get("NumberOfPoints")),
        "isRecentlyVerified": charger.get("IsRecentlyVerified"),
    }


def handler(event, context):
    chargers = fetch_chargers()
    items = [to_item(charger) for charger in chargers]
    items = [item for item in items if item["town"]]

    with table.batch_writer() as batch:
        for item in items:
            batch.put_item(Item=item)

    return {"written": len(items)}
