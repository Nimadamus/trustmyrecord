"""Read-only GA4 aggregate checks. Use a reporting identity with viewer access."""
import argparse
from google.oauth2 import service_account
from google.auth.transport.requests import AuthorizedSession

parser = argparse.ArgumentParser()
parser.add_argument("credentials")
parser.add_argument("property", type=int)
parser.add_argument("start")
parser.add_argument("end")
args = parser.parse_args()
session = AuthorizedSession(service_account.Credentials.from_service_account_file(
    args.credentials, scopes=["https://www.googleapis.com/auth/analytics.readonly"]))
dates = [dict(startDate=args.start, endDate=args.end)]


def report(version, method, **params):
    url = f"https://analyticsdata.googleapis.com/{version}/properties/{args.property}:{method}"
    response = session.post(url, json=dict(dateRanges=dates, **params), timeout=30)
    response.raise_for_status()
    data = response.json()
    for row in data.get("funnelTable", data).get("rows", []):
        print(*(v["value"] for v in row.get("dimensionValues", []) + row["metricValues"]))


for dimension, field, pattern in [
        ("eventName", "pagePath", "/betlegend-pro(/.*)?"),
        ("eventName", "pagePath", "/betlegend-pro/"),
        ("eventName", "pagePath", "/betlegend-pro/app/"),
        ("newVsReturning", "pagePath", "/betlegend-pro/app/"),
        ("eventName", "pagePathPlusQueryString", "/betlegend-pro/app/.*(away|home|focus|sourceTrend).*"),
        ("eventName", "pagePathPlusQueryString", "/(login|register)/.*betlegend-pro.*"),
        ("eventName", "eventName", "blp_.*|betlegend_.*")]:
    print(pattern, dimension, "users events sessions")
    report("v1beta", "runReport", dimensions=[dict(name=dimension)],
           metrics=[dict(name=k) for k in ("totalUsers", "eventCount", "sessions")],
           dimensionFilter=dict(filter=dict(fieldName=field, stringFilter=dict(
               matchType="FULL_REGEXP", value=pattern))))

for event in ("sign_up", "begin_checkout", "tmr_pro_purchase"):
    print("Closed funnel to", event)
    location = dict(eventParameterName="page_location",
                    stringFilter=dict(matchType="CONTAINS", value="/betlegend-pro/app/"))
    view = dict(eventName="page_view", funnelParameterFilterExpression=dict(funnelParameterFilter=location))
    report("v1alpha", "runFunnelReport", funnel=dict(steps=[
        dict(name="app", filterExpression=dict(funnelEventFilter=view)),
        dict(name=event, filterExpression=dict(funnelEventFilter=dict(eventName=event)))]))
