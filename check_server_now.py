import json
import urllib.request
from pathlib import Path

inst_file = Path(r"C:\Users\Pulkit\AppData\Roaming\YienoStudio\instance.json")
print("instance.json exists:", inst_file.exists())
if inst_file.exists():
    try:
        data = json.loads(inst_file.read_text(encoding="utf-8"))
        print("Data:", data)
        url = f"http://127.0.0.1:{data['port']}/api/ping"
        req = urllib.request.Request(url, headers={"X-Studio-Token": data["token"]})
        with urllib.request.urlopen(req, timeout=2.0) as r:
            print("Ping response:", r.read().decode())
    except Exception as e:
        print("Ping error:", e)
