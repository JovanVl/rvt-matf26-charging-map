import math

from functions.db import table
from functions.responses import json_response
from functions.towns import normalize_town, town_from_address


def parse_filter_parameters(parameters):
    verified_only = parameters.get("verified") == "true"

    try:
        minimum_points = int(parameters.get("minPoints", "0"))
    except (TypeError, ValueError):
        minimum_points = 0

    return verified_only, max(minimum_points, 0)


def matches_filters(charger, verified_only, minimum_points):
    if verified_only and charger.get("isRecentlyVerified") is not True:
        return False

    if minimum_points > 0:
        try:
            points = int(charger.get("numberOfPoints") or 0)
        except (TypeError, ValueError):
            return False
        if points < minimum_points:
            return False

    return True


def distance_km(first_latitude, first_longitude, second_latitude, second_longitude):
    earth_radius_km = 6371
    first_latitude_radians = math.radians(first_latitude)
    second_latitude_radians = math.radians(second_latitude)
    latitude_delta = math.radians(second_latitude - first_latitude)
    longitude_delta = math.radians(second_longitude - first_longitude)

    haversine = (
        math.sin(latitude_delta / 2) ** 2
        + math.cos(first_latitude_radians)
        * math.cos(second_latitude_radians)
        * math.sin(longitude_delta / 2) ** 2
    )
    return earth_radius_km * 2 * math.atan2(
        math.sqrt(haversine),
        math.sqrt(1 - haversine),
    )


def handler(event, context):
    parameters = event.get("queryStringParameters") or {}
    chargers = []
    start_key = None

    while True:
        scan_arguments = {}
        if start_key:
            scan_arguments["ExclusiveStartKey"] = start_key

        result = table.scan(**scan_arguments)
        chargers.extend(result.get("Items", []))

        start_key = result.get("LastEvaluatedKey")
        if not start_key:
            break

    verified_only, minimum_points = parse_filter_parameters(parameters)

    if parameters.get("lat") is not None and parameters.get("lon") is not None and parameters.get("radius") is not None:
        try:
            selected_latitude = float(parameters["lat"])
            selected_longitude = float(parameters["lon"])
            radius_km = float(parameters["radius"])
        except (TypeError, ValueError):
            return json_response(400, {"message": "Invalid latitude, longitude or radius"})

        if radius_km < 0 or radius_km > 100:
            return json_response(400, {"message": "Radius must be between 0 and 100 km"})

        nearby_chargers = []
        for charger in chargers:
            if not matches_filters(charger, verified_only, minimum_points):
                continue
            try:
                charger_latitude = float(charger["latitude"])
                charger_longitude = float(charger["longitude"])
            except (KeyError, TypeError, ValueError):
                continue

            distance = distance_km(
                selected_latitude,
                selected_longitude,
                charger_latitude,
                charger_longitude,
            )
            if distance <= radius_km:
                nearby_chargers.append({
                    **charger,
                    "distanceKm": distance,
                })

        nearby_chargers.sort(key=lambda charger: charger["distanceKm"])
        return json_response(
            200,
            {
                "town": None,
                "chargers": nearby_chargers,
                "count": len(nearby_chargers),
            },
        )

    chargers = [
        charger
        for charger in chargers
        if matches_filters(charger, verified_only, minimum_points)
    ]

    if parameters.get("all") == "true":
        return json_response(
            200,
            {
                "town": None,
                "chargers": chargers,
                "count": len(chargers),
            },
        )

    town = normalize_town(parameters.get("town"))
    chargers = [
        charger
        for charger in chargers
        if normalize_town(charger.get("town")) == town
        or (
            not normalize_town(charger.get("townRaw"))
            and town_from_address({
                "Town": "",
                "Postcode": charger.get("postcode"),
            }) == town
        )
    ]

    return json_response(
        200,
        {
            "town": town,
            "chargers": chargers,
            "count": len(chargers),
        },
    )
