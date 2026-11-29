import shapefile, json
from shapely.geometry import shape, Point
from shapely.strtree import STRtree
r = shapefile.Reader(__import__("os").path.join(__import__("os").path.dirname(__import__("os").path.abspath(__file__)), "..", "..", "pipeline", "cache", "datameet", "Admin2"))
geoms, names = [], []
for sr in r.shapeRecords():
    geoms.append(shape(sr.shape.__geo_interface__).buffer(0)); names.append(sr.record["ST_NM"])
print(sorted(set(names)))
NM = {"Andhra Pradesh":"AP","Arunachal Pradesh":"AR","Assam":"AS","Bihar":"BR","Chhattisgarh":"CT","Goa":"GA","Gujarat":"GJ","Haryana":"HR","Himachal Pradesh":"HP","Jharkhand":"JH","Karnataka":"KA","Kerala":"KL","Madhya Pradesh":"MP","Maharashtra":"MH","Manipur":"MN","Meghalaya":"ML","Mizoram":"MZ","Nagaland":"NL","Odisha":"OR","Punjab":"PB","Rajasthan":"RJ","Sikkim":"SK","Tamil Nadu":"TN","Telangana":"TG","Tripura":"TR","Uttar Pradesh":"UP","Uttarakhand":"UT","West Bengal":"WB","Andaman and Nicobar Islands":"AN","Andaman & Nicobar Island":"AN","Chandigarh":"CH","Delhi":"DL","NCT of Delhi":"DL","Jammu and Kashmir":"JK","Jammu & Kashmir":"JK","Ladakh":"LA","Lakshadweep":"LD","Puducherry":"PY","Dadra and Nagar Haveli and Daman and Diu":"DH"}
def find(lon,lat,tol=0):
    p=Point(lon,lat)
    for g,n in zip(geoms,names):
        if (g.distance(p)<=tol): return n
    return None
for c in json.load(open("data/cities.json")):
    n = find(c["lon"],c["lat"])
    code = NM.get(n, n) if n else None
    if code != c["state"]:
        n2 = find(c["lon"],c["lat"],0.05)
        print("CITY", c["id"], c["state"], "->", n, "| within 0.05deg:", n2)
for f in ["wonders","infra","resources"]:
    for o in json.load(open(f"data/{f}.json")):
        if find(o["lon"],o["lat"]) is None and find(o["lon"],o["lat"],0.08) is None:
            print(f.upper(), o["id"], o["lat"], o["lon"])
