#!/usr/bin/env python3
"""Build data/commerce.json — freight corridors (city-id chains from cities.json) and port /
airport traffic. Port/airport coordinates are taken from infra.json when the name matches,
else from the nearest city in cities.json."""
from adv_common import dump, load, cities

CITY = {c["id"]: c for c in cities()}
inf = load("infra.json"); INFRA = inf if isinstance(inf, list) else inf["infra"]

# id | kind | name | city chain | volume | vintage
FR = """
edfc|rail-dfc|Eastern Dedicated Freight Corridor (Ludhiana–Sonnagar)|ludhiana ambala saharanpur meerut aligarh kanpur prayagraj varanasi gaya|1,337 km; fully commissioned 2024; mainly coal, steel, foodgrain (Sonnagar near Dehri-on-Sone)|2024
wdfc|rail-dfc|Western Dedicated Freight Corridor (Dadri–JNPT)|noida gurugram jaipur ajmer ahmedabad vadodara bharuch surat vapi vasai-virar mumbai|1,506 km; double-stack container corridor, final JNPT section due 2025-26|2025
coal-talcher-paradip|rail|Talcher coalfield → Paradip (rail-sea coal to southern power plants)|talcher cuttack paradip|Mahanadi Coalfields is India's largest coal-producing subsidiary|2023-24
coal-ib-talcher-south|rail|Mahanadi coal → Andhra & Tamil Nadu thermal plants (East Coast rail)|sambalpur talcher berhampur visakhapatnam vijayawada nellore chennai|Coal rakes on the Howrah–Chennai trunk|2023-24
coal-korba-west|rail|Korba/Gevra coal → Maharashtra & western grid|korba bilaspur raipur bhilai nagpur chandrapur|SECL Gevra is among the world's largest coal mines|2023-24
coal-singrauli-north|rail|Singrauli (NCL) coal → north Indian power hubs|singrauli rewa prayagraj kanpur agra delhi|Much Singrauli coal is burnt at pit-head plants; the rest moves north|2023-24
coal-jharia-bengal|rail|Jharia/Raniganj coal → Bengal industry & Kolkata|dhanbad asansol durgapur kolkata|India's oldest coalfields feeding the Damodar valley steel and power belt|2023-24
iron-ore-bailadila|rail|Bailadila iron ore → Visakhapatnam (Kirandul–Kottavalasa line)|jagdalpur koraput visakhapatnam|NMDC ore for export and the Vizag steel plant|2023-24
gq|road|Golden Quadrilateral (Delhi–Kolkata–Chennai–Mumbai)|delhi agra kanpur prayagraj varanasi dhanbad asansol durgapur kolkata kharagpur cuttack bhubaneswar berhampur visakhapatnam rajahmundry vijayawada nellore chennai bengaluru davanagere hubballi belagavi kolhapur pune mumbai surat vadodara ahmedabad udaipur ajmer jaipur gurugram delhi|5,846 km four/six-lane loop, completed 2012|2012
ns-corridor|road|North–South Corridor (Srinagar–Kanyakumari)|srinagar jammu jalandhar ludhiana delhi agra gwalior jhansi sagar nagpur hyderabad kurnool bengaluru salem madurai tirunelveli kanyakumari|~4,000 km (NHDP Phase II)|2023
ew-corridor|road|East–West Corridor (Porbandar–Silchar)|porbandar rajkot udaipur chittorgarh kota jhansi kanpur lucknow ayodhya gorakhpur muzaffarpur darbhanga purnia siliguri guwahati silchar|~3,300 km (NHDP Phase II)|2023
nw1|waterway|National Waterway 1 — Ganga (Prayagraj–Haldia)|prayagraj varanasi ghazipur patna bhagalpur malda kolkata haldia|1,620 km; Jal Marg Vikas project terminals at Varanasi, Sahibganj, Haldia|2023-24
nw2|waterway|National Waterway 2 — Brahmaputra (Dhubri–Sadiya)|guwahati tezpur jorhat dibrugarh|891 km; linked to Kolkata/Haldia via the Indo-Bangladesh Protocol Route|2023-24
nw3|waterway|National Waterway 3 — West Coast Canal (Kollam–Kottapuram)|kollam alappuzha kochi|205 km incl. Champakara and Udyogmandal canals|2023-24
coastal-west|coastal|Sagarmala west coast shipping route|gandhidham jamnagar porbandar mumbai ratnagiri vasco-da-gama karwar mangaluru kochi|Coastal cargo (coal, petroleum, containers, cement)|2023-24
coastal-east|coastal|Sagarmala east coast shipping route|haldia paradip visakhapatnam kakinada chennai thoothukudi|Incl. rail-sea coal from Paradip to Tamil Nadu plants|2023-24
coastal-andaman|coastal|Mainland–Andaman shipping lifeline|kolkata visakhapatnam chennai port-blair campbell-bay|Passenger and supply ships to Sri Vijaya Puram|2023-24
"""

flows = []
for line in FR.strip().splitlines():
    id, kind, name, chain, vol, vint = line.split("|")
    cs = chain.split()
    for c in cs: assert c in CITY, (id, c)
    flows.append(dict(id=id, kind=kind, name=name, cities=cs, volume=vol, vintage=vint))

def find_infra(kind, key):
    m = [x for x in INFRA if x["kind"] == kind and key.lower() in x["name"].lower()]
    return m[0] if m else None

# id | kind | infra-name match key or @city-id | display name | value
TR = """
paradip|port|Paradip|Paradip Port|145.4
kandla|port|Deendayal|Deendayal Port (Kandla)|132.4
jnpa|port|Jawaharlal Nehru|Jawaharlal Nehru Port (JNPA)|85.8
vizag-port|port|Visakhapatnam Port|Visakhapatnam Port|81.1
mumbai-port|port|Mumbai Port|Mumbai Port|64.6
chennai-port|port|Chennai Port|Chennai Port|51.5
kamarajar|port|Kamarajar|Kamarajar Port (Ennore)|44.6
nmpt|port|New Mangalore|New Mangalore Port|45.0
voc|port|Chidambaranar|V.O. Chidambaranar Port (Tuticorin)|41.4
cochin-port|port|Cochin Port|Cochin Port|36.0
haldia|port|Haldia|Haldia Dock Complex (SMP Kolkata)|48.0
kolkata-dock|port|Kolkata|Kolkata Dock System (SMP Kolkata)|18.4
mormugao|port|Mormugao|Mormugao Port|23.8
mundra|port|Mundra|Mundra Port|180.0
sikka|port|Sikka|Sikka / Reliance Jamnagar terminals|70.0
krishnapatnam|port|Krishnapatnam|Krishnapatnam Port|50.0
dahej|port|Dahej|Dahej Port|45.0
dhamra|port|Dhamra|Dhamra Port|40.0
gangavaram|port|Gangavaram|Gangavaram Port|35.0
hazira|port|Hazira|Hazira Port|27.0
kakinada|port|Kakinada|Kakinada Port|20.0
pipavav|port|Pipavav|Pipavav Port|15.0
del|airport|Delhi|Delhi (Indira Gandhi Intl)|73.7
bom|airport|Mumbai|Mumbai (Chhatrapati Shivaji Maharaj Intl)|52.8
blr|airport|Bengaluru|Bengaluru (Kempegowda Intl)|37.5
hyd|airport|Hyderabad|Hyderabad (Rajiv Gandhi Intl)|25.0
maa|airport|Chennai|Chennai Intl|20.9
ccu|airport|Kolkata|Kolkata (Netaji Subhas Chandra Bose Intl)|19.8
amd|airport|Ahmedabad|Ahmedabad (Sardar Vallabhbhai Patel Intl)|11.6
cok|airport|Cochin|Kochi (Cochin Intl)|10.5
pnq|airport|Pune|Pune|9.5
gau|airport|Guwahati|Guwahati (Lokpriya Gopinath Bordoloi Intl)|6.5
lko|airport|Lucknow|Lucknow (Chaudhary Charan Singh Intl)|5.7
jai|airport|Jaipur|Jaipur Intl|5.5
goi|airport|Dabolim|Goa (Dabolim)|4.7
gox|airport|Mopa|Goa (Manohar Intl, Mopa)|4.4
bbi|airport|Bhubaneswar|Bhubaneswar (Biju Patnaik Intl)|4.6
trv|airport|Thiruvananthapuram|Thiruvananthapuram Intl|4.4
sxr|airport|Srinagar|Srinagar|4.2
ccj|airport|Calicut|Kozhikode (Calicut Intl)|3.9
idr|airport|Indore|Indore (Devi Ahilyabai Holkar)|3.7
pat|airport|Patna|Patna (Jay Prakash Narayan)|3.5
ixc|airport|Chandigarh|Chandigarh Intl|3.4
ixb|airport|Bagdogra|Bagdogra|3.3
vns|airport|Varanasi|Varanasi (Lal Bahadur Shastri Intl)|3.2
atq|airport|Amritsar|Amritsar (Sri Guru Ram Dass Jee Intl)|3.1
cjb|airport|@coimbatore|Coimbatore Intl|2.9
vtz|airport|@visakhapatnam|Visakhapatnam|2.9
nag|airport|Nagpur|Nagpur (Dr Babasaheb Ambedkar Intl)|2.8
ixe|airport|@mangaluru|Mangaluru Intl|2.2
"""
traffic = []
for line in TR.strip().splitlines():
    id, kind, key, name, val = line.split("|")
    if key.startswith("@"):
        c = CITY[key[1:]]; lat, lon = c["lat"], c["lon"]
    else:
        x = find_infra(kind, key); assert x, (id, key); lat, lon = x["lat"], x["lon"]
    if kind == "port":
        unit, vint = "million tonnes", "2023-24 (major ports: IPA; non-major: maritime boards/operators, approx.)"
    else:
        unit, vint = "million passengers", "FY2023-24 (AAI traffic statistics, approx.)"
    traffic.append(dict(id=f"{kind}-{id}", kind=kind, name=name, lat=lat, lon=lon, value=float(val), unit=unit, vintage=vint))

dump("commerce.json", {"freight": flows, "traffic": traffic})
print(len(flows), "flows", len(traffic), "traffic")
