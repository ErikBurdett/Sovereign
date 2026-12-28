"""Build the offline scenario reference from the pinned World Factbook JSON archive."""
from html import unescape
import json
from pathlib import Path
import re
import sys
import unicodedata
from zipfile import ZipFile

REV = "144d6977b2b01ac1cbd220de754c0a005616760b"
# Country filenames follow the Factbook identifiers, not ISO.
alternate = dict(ARE="ae", TUR="tu", TLS="tt", DOM="dr", CIV="iv", COD="cg",
                 COG="cf", CAF="ct", CPV="cv", MMR="bm")
# No comparable, current national armed-forces total in this snapshot.
missing = set("PSX SAH ISL MUS VUT SLB SDN SYR YEM LBY".split())


def simple(name):
    return re.sub("[^a-z]", "", unicodedata.normalize("NFD", unescape(name).lower()))


def number(raw, scale=False):
    return float(raw.replace(",", "")) * (1000 if scale else 1)


def estimate(text):
    # First reported service total, no additions for reserves or separate forces.
    # "35-40,000" and "850,000-1 million" have different implied scales.
    match = re.search(r"(\d[\d,]*(?:\.\d+)?)(?:-(\d[\d,]*(?:\.\d+)?))?( million)?", text)
    left, right, million = match.groups()
    x = number(left, right is not None and "," not in left and "," in right)
    if million and x < 10:
        x *= 1000000
    y = x if not right else number(right) * (1000000 if million else 1)
    return round((x+y)/2)


def extract(z):
    table, files = {}, {}
    for path in z.namelist():
        if not path.endswith(".json"):
            continue
        data = json.loads(z.read(path))
        if "Government" not in data:
            continue
        name = data["Government"].get("Country name", {}).get("conventional short form", {}).get("text", "")
        record = (path.split("/", 1)[1], data)
        table[simple(name)] = record
        files[Path(path).stem] = record
    profiles, foundations = {}, {}
    for code, place in sorted(json.loads(Path("assets/regions.json").read_text()).items()):
        if code == 'PSX':
            continue
        path, data = files[alternate[code]] if code in alternate else table[simple(place["name"])]
        power = data.get("Energy", {}).get("Electricity generation sources", {})
        bases = {}
        for key in ("nuclear","solar","wind","hydroelectricity","geothermal"):
            text = power.get(key, {}).get("text", "")
            match = re.search(r"([0-9.]+)%.*?(20\d\d)", text)
            if match and float(match[1]) >= 25 and float(match[1]) > bases.get('power',['',0])[1]:
                bases["power"] = [key,float(match[1]),int(match[2])]
        broadband = data.get("Communications", {}).get("Broadband - fixed subscriptions", {})
        match = re.match(r"([0-9.]+) \((20\d\d)", broadband.get("subscriptions per 100 inhabitants", {}).get("text", ""))
        if match and float(match[1]) >= 20:
            bases["broadband"] = [float(match[1]),int(match[2])]
        fields = data.get("Economy", {})
        sectors = (fields.get("Industries",{}).get("text","")+" "+fields.get("Agricultural products",{}).get("text","")).lower()
        for product, pattern in dict(grain=r"wheat|rice|maize|barley",timber="wood|timber|logging|lumber",iron="steel|iron|metallurgy",oil=r"crude oil|petroleum|oil extraction",silicon="semiconductor|electronic",luxury="textiles|jewel|tourism",spices="spices|pepper|cinnamon|clove").items():
            if re.search(pattern,sectors):
                bases.setdefault('goods',[]).append(product)
        if bases:
            foundations[code]=dict(bases,path=path)
        if code in missing:
            continue
        facts = data["Military and Security"]
        text = facts["Military and security service personnel strengths"]["text"]
        services = facts.get("Military and security forces", {}).get("text", "") + " " + text
        flags = {
            "air": r"air force|air corps|air service|air (?:and|&) space|air wing|air self-defense|air component|air arm|air branch|air warfare|aerospace|army aviation",
            "sea": r"navy|naval|maritime|sea forces|marine corps|sea service",
            "marine": r"marines|marine corps|naval infantry|marine infantry|marine brigade",
            "guard": r"national guard|territorial defense|defen[cs]e guard|presidential guard|republican guard|gendarmerie|home guard|border guard|coast guard",
        }
        roles = [key for key, pattern in flags.items() if re.search(pattern, services, re.I)]
        year = int(re.findall(r"20[12]\d", text)[-1])
        n = estimate(text)
        assert 500 <= n <= 2000000 and 2023 <= year <= 2025, (code, n, text[:55])
        profiles[code] = [n, year, roles, path]
    assert len(profiles) == 167
    return profiles, foundations


if __name__ == "__main__":
    with ZipFile(sys.argv[1]) as archive:
        assert all(REV in path for path in archive.namelist())
        profiles, foundations = extract(archive)
    Path("assets/foundations.json").write_text("{\n" + ",\n".join(
        '  "' + k + '": ' + json.dumps(v) for k,v in foundations.items()) + "\n}\n")
    Path("assets/personnel.json").write_text("{\n" + ",\n".join(
        '  "' + k + '": ' + json.dumps(v) for k,v in profiles.items()) + "\n}\n")
