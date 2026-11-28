import json, math, sys
sys.path.insert(0, __file__.rsplit("/",1)[0])
from cities_data import C, POP_EST, GDP
OUT = "/home/claude/india-civ/data/cities.json"

FOOD = {"PB":14,"HR":12,"UP":11,"BR":10,"WB":11,"AP":11,"TG":9,"TN":9,"MP":10,"MH":8,"GJ":8,"KA":8,"KL":9,
 "OR":9,"CT":9,"AS":9,"RJ":6,"JH":6,"HP":6,"UT":6,"JK":6,"LA":2,"DL":4,"CH":5,"GA":6,"AR":6,"ML":6,"MN":7,
 "MZ":6,"NL":6,"SK":6,"TR":7,"AN":4,"LD":4,"PY":7,"DH":5}
B = {  # type -> (food, production, gold, science, culture, faith)
 "tech":(0,1,4,6,1,0),"film":(0,1,3,0,8,0),"finance":(0,0,7,1,0,0),"port":(1,3,2,0,0,0),
 "industry":(0,5,2,0,0,0),"auto":(0,6,3,1,0,0),"textile":(0,4,2,0,1,0),"pharma":(0,3,2,4,0,0),
 "university":(0,0,0,7,2,0),"space":(0,1,0,9,1,0),"military":(0,2,0,1,0,0),"holy":(0,0,1,0,2,14),
 "heritage":(0,0,1,0,6,2),"government":(0,0,2,1,1,0),"tourism":(0,0,2,0,3,1),"agri":(5,1,1,0,0,0),
 "mining":(0,5,2,0,0,0),"energy":(0,5,1,0,0,0),"steel":(0,7,2,0,0,0),"petro":(0,5,3,0,0,0),
 "diamond":(0,2,4,0,1,0),"tea":(2,1,2,0,1,0),"fishing":(4,1,0,0,0,0),"aviation":(0,3,1,3,0,0)}

KEYS=["food","production","gold","science","culture","faith"]
OVR = {"delhi":{"gold":29,"science":24},"mumbai":{"science":16,"culture":23},"chennai_":{},"gurugram":{"gold":24},"kolkata":{"gold":26},"chennai":{"gold":27,"science":18},
 "varanasi":{"faith":24,"culture":16},"amritsar":{"faith":22},"tirupati":{"faith":22},"prayagraj":{"faith":21},
 "bodh-gaya":{"faith":20},"puri":{"faith":20},"haridwar":{"faith":20},"ajmer":{"faith":19},"madurai":{"faith":20},
 "kolkata_":{}}
def clamp(v): return max(1, min(30, int(round(v))))
out = []
for row in C:
    cid,name,st,lat,lon,pop,tier,cap,title,dist,facts = row
    pe = POP_EST.get(cid) or int(round(pop*(1.3 if tier<=2 else 1.2), -3))
    districts = []
    for d in dist.split(";"):
        t,n = d.split(":",1); districts.append({"type":t,"name":n})
    s = max(0.0, min(1.0, (math.log10(max(pe,5000))-4.3)/(7.5-4.3)))
    y = [FOOD[st]-3*s, 2+9*s, 1+12*s, 1+5*s, 2+6*s, 1+2*s]
    for d in districts:
        for k,v in enumerate(B[d["type"]]): y[k]+=v
    if cid in GDP: y[2] += 7*math.log10(1+GDP[cid])/2.5
    if cap == "national": y[2]+=4; y[4]+=3
    for k,v in OVR.get(cid,{}).items(): y[KEYS.index(k)] = v
    yi = [clamp(v) for v in y]
    c = {"id":cid,"name":name,"state":st,"lat":lat,"lon":lon,"population":pop,"populationEst":pe}
    if cid in GDP: c["gdpUsdBn"] = GDP[cid]
    c["tier"] = tier
    if cap: c["capital"] = cap
    c["title"] = title
    c["districts"] = districts
    c["yields"] = dict(zip(["food","production","gold","science","culture","faith"], yi))
    c["facts"] = facts.split("|")
    out.append(c)
json.dump(out, open(OUT,"w"), ensure_ascii=False, indent=1)
print(len(out))
