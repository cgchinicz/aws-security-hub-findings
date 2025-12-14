#!/usr/bin/env python3
import base64
import json
import urllib.parse
import threading
import requests
import platform
import subprocess
import webbrowser
from flask import Flask, redirect, request
from datetime import datetime, timedelta
import boto3
import os

# —— Cognito & Proxy config ——
CLIENT_ID        = "4a2vb2k79v0niig5o1vj6vev00"
COGNITO_DOMAIN   = "https://us-east-14qcl4rqho.auth.us-east-1.amazoncognito.com"
REDIRECT_URI     = "http://localhost:8000/callback"
SCOPES           = "openid email phone profile aws.cognito.signin.user.admin"
TOKEN_ENDPOINT   = f"{COGNITO_DOMAIN}/oauth2/token"
AUTH_ENDPOINT    = f"{COGNITO_DOMAIN}/login"

# —— YOUR API-Gateway config ——
API_GATEWAY_URL  = "https://weather.chinicz.com"

# —— mTLS certificate & key ——
HERE = os.path.dirname(os.path.abspath(__file__))
CLIENT_CERT = os.path.join(HERE, "my_client.pem")
CLIENT_KEY  = os.path.join(HERE, "my_client.key")

# —— Fetch Cognito client secret automatically ——
POOL_ID = "us-east-1_4QCl4RqHO"
REGION  = "us-east-1"

cognito = boto3.client("cognito-idp", region_name=REGION)
resp = cognito.describe_user_pool_client(
    UserPoolId=POOL_ID,
    ClientId=CLIENT_ID
)
CLIENT_SECRET = resp["UserPoolClient"]["ClientSecret"]
print("Fetched Cognito client secret\n")

# —— Startup prompts ——
DEFAULT_LAT = input("Enter latitude (lat): ").strip()
DEFAULT_LON = input("Enter longitude (lon): ").strip()
_appid      = input("Enter your WEATHER API key (appid): ").strip()
APPID       = _appid.strip("{}")

app = Flask(__name__)
access_token = None
id_token = None
refresh_token = None
token_expires_at = None

def open_url(url: str):
    release = platform.uname().release.lower()
    if "microsoft" in release:
        subprocess.run(["cmd.exe", "/C", "start", "", url], check=False)
    elif platform.system() == "Darwin":
        subprocess.call(["open", url])
    elif platform.system() == "Windows":
        subprocess.call(["start", url], shell=True)
    else:
        try:
            subprocess.call(["xdg-open", url])
        except Exception:
            webbrowser.open(url)

def format_time(ts: int, offset: int) -> str:
    return (datetime.utcfromtimestamp(ts) + timedelta(seconds=offset)).strftime("%Y-%m-%d %H:%M")

def refresh_tokens():
    global access_token, id_token, refresh_token, token_expires_at
    
    if not refresh_token:
        return False
        
    b64 = base64.b64encode(f"{CLIENT_ID}:{CLIENT_SECRET}".encode()).decode()
    tok = requests.post(
        TOKEN_ENDPOINT,
        data=urllib.parse.urlencode({
            "grant_type": "refresh_token",
            "refresh_token": refresh_token
        }),
        headers={
            "Content-Type": "application/x-www-form-urlencoded",
            "Authorization": f"Basic {b64}"
        }
    ).json()
    
    if "id_token" in tok:
        access_token = tok.get("access_token")
        id_token = tok["id_token"]
        expires_in = tok.get("expires_in", 900)
        token_expires_at = datetime.now() + timedelta(seconds=expires_in)
        print("Access Token:", access_token)
        print("ID Token:", id_token)
        return True
    return False

@app.route("/")
def index():
    params = {
        "response_type": "code",
        "client_id": CLIENT_ID,
        "redirect_uri": REDIRECT_URI,
        "scope": SCOPES,
    }
    return redirect(f"{AUTH_ENDPOINT}?{urllib.parse.urlencode(params)}")

@app.route("/callback")
def callback():
    global access_token, id_token, refresh_token, token_expires_at
    code = request.args.get("code")
    if not code:
        return "Missing code", 400

    b64 = base64.b64encode(f"{CLIENT_ID}:{CLIENT_SECRET}".encode()).decode()
    tok = requests.post(
        TOKEN_ENDPOINT,
        data=urllib.parse.urlencode({
            "grant_type": "authorization_code",
            "client_id": CLIENT_ID,
            "code": code,
            "redirect_uri": REDIRECT_URI
        }),
        headers={
            "Content-Type": "application/x-www-form-urlencoded",
            "Authorization": f"Basic {b64}"
        }
    ).json()

    access_token = tok.get("access_token")
    id_token = tok.get("id_token")
    refresh_token = tok.get("refresh_token")
    expires_in = tok.get("expires_in", 900)
    token_expires_at = datetime.now() + timedelta(seconds=expires_in)
    print("Access Token:", access_token)
    print("ID Token:", id_token)
    return redirect(f"/weather?lat={DEFAULT_LAT}&lon={DEFAULT_LON}")

@app.route("/weather", methods=["GET"])
def weather():
    global id_token, token_expires_at

    lat = request.args.get("lat", DEFAULT_LAT)
    lon = request.args.get("lon", DEFAULT_LON)

    # check if token is expired and refresh if needed
    if token_expires_at and datetime.now() >= token_expires_at:
        if not refresh_tokens():
            return redirect("/")
    
    if not id_token:
        return "Not authenticated", 401
    
    s = requests.Session()
    s.trust_env = False

    url = f"{API_GATEWAY_URL.rstrip('/')}/hello-world-oath2-cognito"
    params = {"lat": lat, "lon": lon, "appid": APPID, "units": "metric"}

    data_resp = s.get(
        url,
        params=params,
        headers={"Authorization": f"Bearer {id_token.strip()}"},
        cert=(CLIENT_CERT, CLIENT_KEY),
        verify=True
    )

    data_resp.raise_for_status()
    data = data_resp.json()

    off = data["timezone_offset"]
    tz  = data["timezone"]
    current = data["current"]
    current_html = f"""
      <h2>Right now</h2>
      <p><strong>{format_time(current["dt"], off)}</strong> — 
         {current["temp"]}°C, {current["weather"][0]["description"].title()}</p>
    """

    hr_rows = "".join(
      f"<tr><td>{format_time(h['dt'],off)}</td>"
      f"<td>{h['temp']}\u2009°C</td>"
      f"<td>{h['weather'][0]['description'].title()}</td>"
      f"<td>{int(h.get('pop',0)*100)}%</td></tr>"
      for h in data["hourly"][:12]
    )
    hourly_html = f"""
      <h2>Next 12 Hours</h2>
      <table border=1 cellpadding=4>
        <tr><th>Time</th><th>Temp</th><th>Condition</th><th>Precip %</th></tr>
        {hr_rows}
      </table>
    """

    dy_rows = "".join(
      f"<tr><td>{format_time(d['dt'],off).split()[0]}</td>"
      f"<td>{d['temp']['min']}\u2009°C</td>"
      f"<td>{d['temp']['max']}\u2009°C</td>"
      f"<td>{d['weather'][0]['description'].title()}</td></tr>"
      for d in data["daily"][:7]
    )
    daily_html = f"""
      <h2>Next 7 Days</h2>
      <table border=1 cellpadding=4>
        <tr><th>Date</th><th>Min</th><th>Max</th><th>Condition</th></tr>
        {dy_rows}
      </table>
    """

    form_html = f"""
      <h3>Check another city</h3>
      <form method="GET" action="/weather">
        <label>Lat: <input name="lat" value="{lat}"></label>
        <label>Lon: <input name="lon" value="{lon}"></label>
        <button>Go</button>
      </form>
    """

    html = f"""<!doctype html>
    <html><head><meta charset="utf-8"><title>Weather</title>
      <style>
        body {{ font-family:sans-serif; max-width:800px; margin:1em auto }}
        table {{ width:100%; border-collapse:collapse; margin-bottom:1em }}
        th {{ background:#ddd }}
        form {{ margin-top:2em }} label {{ margin-right:1em }}
      </style>
    </head><body>
      <h1>Forecast for {tz} ({lat}, {lon})</h1>
      {current_html}
      {hourly_html}
      {daily_html}
      {form_html}
    </body></html>
    """
    return html

if __name__ == "__main__":
    threading.Timer(1.0, lambda: open_url("http://localhost:8000/")).start()
    app.run(port=8000, debug=False)