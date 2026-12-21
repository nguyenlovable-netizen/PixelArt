# Gộp samples/*.js thành app/src/main/assets/samples.js (chạy: python3 tools/make_samples.py)
import json, glob, os
names = {"dragon": "Rồng phun lửa trên núi đêm"}
items = []
for f in sorted(glob.glob(os.path.join(os.path.dirname(__file__), "..", "samples", "*.js"))):
    k = os.path.basename(f)[:-3]
    items.append({"name": names.get(k, k), "code": open(f, encoding="utf-8").read()})
out = os.path.join(os.path.dirname(__file__), "..", "app", "src", "main", "assets", "samples.js")
open(out, "w", encoding="utf-8").write("window.SAMPLES = " + json.dumps(items, ensure_ascii=False) + ";\n")
print("ok", len(items), "mẫu")
