from boto3.dynamodb.conditions import Key

from functions.db import table
from functions.responses import json_response
from functions.towns import normalize_town


def handler(event, context):
    parameters = event.get("queryStringParameters") or {}

    if parameters.get("all") == "true":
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

        return json_response(
            200,
            {
                "town": None,
                "chargers": chargers,
                "count": len(chargers),
            },
        )

    town = normalize_town(parameters.get("town"))

    result = table.query(
        IndexName="TownIndex",
        KeyConditionExpression=Key("town").eq(town),
    )
    chargers = result.get("Items", [])

    return json_response(
        200,
        {
            "town": town,
            "chargers": chargers,
            "count": len(chargers),
        },
    )
