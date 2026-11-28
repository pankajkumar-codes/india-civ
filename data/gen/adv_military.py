#!/usr/bin/env python3
"""Build data/military.json — publicly well-known defence establishments only (city-level
coordinates, Wikipedia-level public facts). No unit strengths, deployments or sensitive details."""
from adv_common import dump

# id | name | branch | kind | lat | lon | blurb
RAW = """
ihq-mod|Integrated HQ of MoD & HQ Integrated Defence Staff|joint|national-hq|28.615|77.205|Tri-service headquarters around South Block, New Delhi.
anc|Andaman & Nicobar Command|joint|command-hq|11.667|92.735|India's first and only tri-service theatre command, at Sri Vijaya Puram (Port Blair), raised 2001.
ndc|National Defence College|joint|academy|28.598|77.214|Senior strategic-studies college for officers and civil servants, New Delhi.
nda|National Defence Academy|joint|academy|18.435|73.770|Tri-service cadet academy at Khadakwasla, Pune.
dssc|Defence Services Staff College|joint|academy|11.365|76.795|Mid-career staff college at Wellington, Nilgiris.
afmc|Armed Forces Medical College|joint|academy|18.502|73.890|Military medical college in Pune.
army-northern|Northern Command HQ|army|command-hq|32.925|75.140|Army command at Udhampur covering J&K and Ladakh.
army-western|Western Command HQ|army|command-hq|30.722|76.880|Army command at Chandimandir near Chandigarh.
army-southwestern|South Western Command HQ|army|command-hq|26.890|75.800|Youngest Army command (2005), Jaipur.
army-central|Central Command HQ|army|command-hq|26.840|80.960|Army command headquartered in Lucknow.
army-eastern|Eastern Command HQ|army|command-hq|22.556|88.338|Army command at Fort William, Kolkata.
army-southern|Southern Command HQ|army|command-hq|18.512|73.885|Oldest Army command (1895), Pune.
army-artrac|Army Training Command (ARTRAC)|army|command-hq|31.100|77.170|Army's doctrine and training command, Shimla.
ima|Indian Military Academy|army|academy|30.333|77.990|Officer academy at Dehradun, founded 1932.
ota-chennai|Officers Training Academy, Chennai|army|academy|12.995|80.180|Short-service commission academy at St Thomas Mount.
ota-gaya|Officers Training Academy, Gaya|army|academy|24.750|84.950|Officer training academy at Gaya, Bihar (2011).
cme|College of Military Engineering|army|academy|18.600|73.830|Corps of Engineers training college at Dapodi, Pune.
mcte|Military College of Telecommunication Engineering|army|academy|22.555|75.760|Signals training college at Mhow.
infantry-school|Infantry School|army|academy|22.552|75.765|Oldest and largest Army training establishment, Mhow.
awc|Army War College|army|academy|22.560|75.755|Higher command training college at Mhow.
hawc|High Altitude Warfare School|army|academy|34.050|74.380|Mountain and snowcraft school at Gulmarg.
cijws|Counter Insurgency & Jungle Warfare School|army|academy|24.500|92.750|Jungle warfare school at Vairengte, Mizoram.
artillery-centre|School of Artillery & Artillery Centre|army|regimental-centre|19.940|73.830|Home of the Regiment of Artillery at Devlali, Nashik.
acc-ahmednagar|Armoured Corps Centre & School|army|regimental-centre|19.090|74.740|Training home of the Armoured Corps, Ahmednagar.
mirc|Mechanised Infantry Regimental Centre|army|regimental-centre|19.080|74.730|Mechanised Infantry's regimental home, Ahmednagar.
madras-regt|Madras Regimental Centre|army|regimental-centre|11.370|76.790|One of the oldest infantry regiments, Wellington.
sikh-regt|Sikh Regimental Centre|army|regimental-centre|23.630|85.520|Regimental centre of the Sikh Regiment at Ramgarh Cantonment.
punjab-regt|Punjab Regimental Centre|army|regimental-centre|23.640|85.510|Regimental centre at Ramgarh, Jharkhand.
rajrif|Rajputana Rifles Regimental Centre|army|regimental-centre|28.590|77.130|Senior-most rifle regiment, Delhi Cantonment.
rajput-regt|Rajput Regimental Centre|army|regimental-centre|27.370|79.630|Regimental centre at Fatehgarh.
jat-regt|Jat Regimental Centre|army|regimental-centre|28.360|79.420|Regimental centre at Bareilly.
mli|Maratha Light Infantry Regimental Centre|army|regimental-centre|15.850|74.500|Regimental centre at Belagavi.
garhwal-rifles|Garhwal Rifles Regimental Centre|army|regimental-centre|29.840|78.680|Regimental centre at Lansdowne, Uttarakhand.
kumaon-regt|Kumaon Regimental Centre|army|regimental-centre|29.640|79.430|Regimental centre at Ranikhet.
dogra-regt|Dogra Regimental Centre|army|regimental-centre|26.780|82.140|Regimental centre at Ayodhya (Faizabad) Cantonment.
assam-regt|Assam Regimental Centre|army|regimental-centre|25.560|91.890|Regimental centre at Happy Valley, Shillong.
bihar-regt|Bihar Regimental Centre|army|regimental-centre|25.630|85.050|Regimental centre at Danapur, Patna.
mahar-regt|Mahar Regimental Centre|army|regimental-centre|23.840|78.740|Regimental centre at Sagar, Madhya Pradesh.
grenadiers|Grenadiers Regimental Centre|army|regimental-centre|23.165|79.940|Regimental centre at Jabalpur.
jak-rif|JAK Rifles Regimental Centre|army|regimental-centre|23.170|79.955|Regimental centre at Jabalpur.
gorkha-11gr|11 Gorkha Rifles Regimental Centre|army|regimental-centre|26.850|80.940|Gorkha regimental centre at Lucknow.
ladakh-scouts|Ladakh Scouts Regimental Centre|army|regimental-centre|34.160|77.580|Mountain infantry regimental centre at Leh.
para-regt|Parachute Regiment Training Centre|army|regimental-centre|12.950|77.620|Parachute Regiment's training centre, Bengaluru.
madras-sappers|Madras Engineer Group|army|regimental-centre|13.000|77.610|Madras Sappers' home in Bengaluru.
bombay-sappers|Bombay Engineer Group|army|regimental-centre|18.560|73.850|Bombay Sappers at Kirkee, Pune.
bengal-sappers|Bengal Engineer Group|army|regimental-centre|29.860|77.890|Bengal Sappers at Roorkee.
navy-wnc|Western Naval Command HQ|navy|command-hq|18.925|72.835|Navy's sword arm, headquartered in Mumbai.
navy-enc|Eastern Naval Command HQ|navy|command-hq|17.690|83.290|Navy command headquartered at Visakhapatnam.
navy-snc|Southern Naval Command HQ|navy|command-hq|9.950|76.270|Navy's training command, Kochi.
naval-dockyard-mumbai|Naval Dockyard Mumbai|navy|naval-base|18.930|72.840|Historic dockyard dating to 1735, Mumbai.
naval-dockyard-vizag|Naval Dockyard Visakhapatnam|navy|naval-base|17.695|83.280|Main repair base of the Eastern Fleet.
ins-kadamba|INS Kadamba (Karwar)|navy|naval-base|14.780|74.130|Naval base at Karwar under Project Seabird.
ins-garuda|INS Garuda|navy|naval-air-station|9.940|76.270|Naval air station at Willingdon Island, Kochi.
ins-hansa|INS Hansa|navy|naval-air-station|15.380|73.830|Naval air station at Dabolim, Goa.
ins-rajali|INS Rajali|navy|naval-air-station|13.070|79.690|Naval air station at Arakkonam, Tamil Nadu.
ins-dega|INS Dega|navy|naval-air-station|17.720|83.220|Naval air station at Visakhapatnam.
ins-jatayu|INS Jatayu|navy|naval-base|8.285|73.050|Naval base at Minicoy, Lakshadweep (2024).
ins-dweeprakshak|INS Dweeprakshak|navy|naval-base|10.560|72.640|Naval detachment at Kavaratti, Lakshadweep.
ins-baaz|INS Baaz|navy|naval-air-station|7.010|93.920|Southernmost naval air station at Campbell Bay, Great Nicobar.
ins-valsura|INS Valsura|navy|training|22.430|70.050|Navy's electrical training school, Jamnagar.
ins-shivaji|INS Shivaji|navy|training|18.750|73.400|Marine engineering training school, Lonavala.
ins-chilka|INS Chilka|navy|training|19.730|85.400|Sailor training establishment on Chilika Lake.
ina|Indian Naval Academy|navy|academy|12.030|75.210|Officer academy at Ezhimala, Kerala.
iaf-wac|Western Air Command HQ|air-force|command-hq|28.580|77.140|IAF command at Subroto Park, New Delhi.
iaf-swac|South Western Air Command HQ|air-force|command-hq|23.220|72.650|IAF command at Gandhinagar.
iaf-cac|Central Air Command HQ|air-force|command-hq|25.440|81.840|IAF command at Prayagraj.
iaf-eac|Eastern Air Command HQ|air-force|command-hq|25.570|91.880|IAF command at Upper Shillong.
iaf-sac|Southern Air Command HQ|air-force|command-hq|8.520|76.940|IAF command at Thiruvananthapuram.
iaf-tc|Training Command HQ|air-force|command-hq|12.970|77.590|IAF Training Command, Bengaluru.
iaf-mc|Maintenance Command HQ|air-force|command-hq|21.130|79.070|IAF Maintenance Command, Nagpur.
afa|Air Force Academy|air-force|academy|17.630|78.400|IAF pre-commissioning academy at Dundigal, Hyderabad.
afs-ambala|Air Force Station Ambala|air-force|air-base|30.370|76.820|One of the IAF's oldest bases; first Rafale squadron arrived 2020.
afs-hindan|Air Force Station Hindan|air-force|air-base|28.700|77.360|Large IAF base near Ghaziabad; Air Force Day parade venue.
afs-adampur|Air Force Station Adampur|air-force|air-base|31.430|75.760|IAF base near Jalandhar.
afs-halwara|Air Force Station Halwara|air-force|air-base|30.750|75.630|IAF base near Ludhiana.
afs-pathankot|Air Force Station Pathankot|air-force|air-base|32.230|75.630|IAF base in northern Punjab.
afs-srinagar|Air Force Station Srinagar|air-force|air-base|33.990|74.770|IAF base sharing Srinagar airport.
afs-leh|Air Force Station Leh|air-force|air-base|34.140|77.550|High-altitude IAF base sharing Leh airport.
afs-chandigarh|Air Force Station Chandigarh|air-force|air-base|30.670|76.790|Transport base sharing Chandigarh airport.
afs-jodhpur|Air Force Station Jodhpur|air-force|air-base|26.250|73.050|IAF base sharing Jodhpur airport.
afs-jamnagar|Air Force Station Jamnagar|air-force|air-base|22.470|70.010|IAF base sharing Jamnagar airport.
afs-pune|Air Force Station Lohegaon|air-force|air-base|18.580|73.920|IAF base sharing Pune airport.
afs-gwalior|Air Force Station Gwalior|air-force|air-base|26.290|78.230|Maharajpur air base, home of the Mirage 2000.
afs-agra|Air Force Station Agra|air-force|air-base|27.160|77.960|Transport and paratroop training base.
afs-bareilly|Air Force Station Bareilly|air-force|air-base|28.420|79.450|IAF base in Uttar Pradesh.
afs-gorakhpur|Air Force Station Gorakhpur|air-force|air-base|26.740|83.450|IAF base sharing Gorakhpur airport.
afs-kalaikunda|Air Force Station Kalaikunda|air-force|air-base|22.340|87.210|IAF base near Kharagpur, West Bengal.
afs-hasimara|Air Force Station Hasimara|air-force|air-base|26.700|89.370|IAF base in the Dooars; second Rafale squadron.
afs-bagdogra|Air Force Station Bagdogra|air-force|air-base|26.680|88.330|IAF base sharing Bagdogra airport near Siliguri.
afs-tezpur|Air Force Station Tezpur|air-force|air-base|26.710|92.780|IAF base on the north bank of the Brahmaputra.
afs-chabua|Air Force Station Chabua|air-force|air-base|27.460|95.120|IAF base in Upper Assam.
afs-jorhat|Air Force Station Jorhat|air-force|air-base|26.730|94.180|Transport base in Assam.
afs-thanjavur|Air Force Station Thanjavur|air-force|air-base|10.720|79.100|IAF base in Tamil Nadu (2013).
afs-sulur|Air Force Station Sulur|air-force|air-base|11.010|77.160|IAF base near Coimbatore; first Tejas squadron.
afs-bidar|Air Force Station Bidar|air-force|air-base|17.910|77.490|Jet trainer base in Karnataka.
afs-hakimpet|Air Force Station Hakimpet|air-force|air-base|17.550|78.520|Helicopter training base, Secunderabad.
afs-yelahanka|Air Force Station Yelahanka|air-force|air-base|13.130|77.610|Bengaluru base hosting the Aero India show.
afs-car-nicobar|Air Force Station Car Nicobar|air-force|air-base|9.150|92.820|IAF base in the Nicobar Islands.
cg-hq|Coast Guard Headquarters|coast-guard|national-hq|28.600|77.220|Indian Coast Guard HQ, New Delhi.
cg-west|Coast Guard Region (West)|coast-guard|regional-hq|18.930|72.830|Regional HQ in Mumbai.
cg-east|Coast Guard Region (East)|coast-guard|regional-hq|13.080|80.290|Regional HQ in Chennai.
cg-ne|Coast Guard Region (North East)|coast-guard|regional-hq|22.560|88.330|Regional HQ in Kolkata.
cg-nw|Coast Guard Region (North West)|coast-guard|regional-hq|23.220|72.640|Regional HQ in Gandhinagar.
cg-an|Coast Guard Region (Andaman & Nicobar)|coast-guard|regional-hq|11.670|92.740|Regional HQ in Sri Vijaya Puram.
assam-rifles-hq|Assam Rifles Directorate General|paramilitary|hq|25.580|91.890|Oldest paramilitary force (1835), HQ Shillong.
bsf-academy|BSF Academy Tekanpur|paramilitary|academy|26.000|78.270|Border Security Force officers' academy near Gwalior.
drdo-hq|DRDO Bhawan|research|hq|28.610|77.210|Headquarters of the Defence Research & Development Organisation, New Delhi.
drdl|DRDL & Missile Complex (Dr APJ Abdul Kalam Missile Complex)|research|lab|17.330|78.520|Missile R&D labs (DRDL, RCI, ASL) in Hyderabad.
dmrl|Defence Metallurgical Research Laboratory|research|lab|17.340|78.510|Materials lab in Hyderabad.
ade|Aeronautical Development Establishment|research|lab|12.960|77.660|UAV and aircraft systems lab, Bengaluru.
ada|Aeronautical Development Agency|research|lab|12.965|77.670|Designer of the Tejas light combat aircraft, Bengaluru.
gtre|Gas Turbine Research Establishment|research|lab|12.950|77.650|Aero-engine lab (Kaveri engine), Bengaluru.
lrde|Electronics & Radar Development Establishment|research|lab|12.970|77.680|Radar lab, Bengaluru.
arde|Armament Research & Development Establishment|research|lab|18.540|73.840|Armaments lab at Pashan, Pune.
hemrl|High Energy Materials Research Laboratory|research|lab|18.530|73.850|Propellants and explosives lab, Pune.
cvrde|Combat Vehicles R&D Establishment|research|lab|13.120|80.100|Designer of the Arjun tank, Avadi.
nstl|Naval Science & Technological Laboratory|research|lab|17.720|83.320|Underwater weapons lab, Visakhapatnam.
npol|Naval Physical & Oceanographic Laboratory|research|lab|10.020|76.300|Sonar lab, Kochi.
tbrl|Terminal Ballistics Research Laboratory|research|lab|30.700|76.800|Ballistics lab, Chandigarh.
drde|Defence R&D Establishment|research|lab|26.220|78.180|Chemical and biological defence lab, Gwalior.
itr-chandipur|Integrated Test Range, Chandipur|research|test-range|21.440|87.020|Missile test range on the Odisha coast near Balasore.
hal-hq|Hindustan Aeronautics Ltd (HQ & Bengaluru complex)|defence-industry|psu|12.950|77.668|India's aerospace PSU; builds Tejas, Dhruv and engines.
hal-nashik|HAL Nashik|defence-industry|psu|20.000|73.900|Aircraft division at Ozar; Su-30MKI assembly, Tejas line.
hal-kanpur|HAL Kanpur|defence-industry|psu|26.450|80.360|Transport aircraft division (Dornier).
hal-lucknow|HAL Lucknow|defence-industry|psu|26.800|80.890|Accessories division.
hal-koraput|HAL Koraput|defence-industry|psu|18.810|82.710|Aero-engine division in Odisha.
hal-tumakuru|HAL Helicopter Factory, Tumakuru|defence-industry|psu|13.430|76.900|Greenfield helicopter factory (2023).
bel|Bharat Electronics Ltd|defence-industry|psu|13.030|77.550|Defence electronics PSU, Bengaluru.
bel-ghaziabad|BEL Ghaziabad|defence-industry|psu|28.670|77.430|Radar and communication unit.
beml|BEML Ltd|defence-industry|psu|12.970|77.700|Heavy vehicles PSU, Bengaluru (plants also at KGF and Mysuru).
bdl|Bharat Dynamics Ltd|defence-industry|psu|17.450|78.500|Missile manufacturer, Hyderabad.
midhani|Mishra Dhatu Nigam|defence-industry|psu|17.350|78.500|Special alloys PSU, Hyderabad.
mdl|Mazagon Dock Shipbuilders|defence-industry|shipyard|18.960|72.845|Builds destroyers and submarines, Mumbai.
grse|Garden Reach Shipbuilders & Engineers|defence-industry|shipyard|22.540|88.310|Warship builder, Kolkata.
csl|Cochin Shipyard|defence-industry|shipyard|9.950|76.290|Built INS Vikrant, India's first indigenous carrier.
gsl|Goa Shipyard|defence-industry|shipyard|15.400|73.810|Patrol-vessel builder at Vasco da Gama.
hsl|Hindustan Shipyard|defence-industry|shipyard|17.680|83.250|Shipyard at Visakhapatnam.
avnl-hvf|Heavy Vehicles Factory, Avadi|defence-industry|ordnance-factory|13.110|80.100|Tank factory (T-90, Arjun) under AVNL.
gcf|Gun Carriage Factory, Jabalpur|defence-industry|ordnance-factory|23.180|79.920|Artillery maker (Dhanush gun) under AWEIL.
ofk|Ordnance Factory Kanpur|defence-industry|ordnance-factory|26.470|80.330|Small-arms and artillery factory.
rfi|Rifle Factory Ishapore|defence-industry|ordnance-factory|22.800|88.380|Historic rifle factory near Kolkata.
oft|Ordnance Factory Tiruchirappalli|defence-industry|ordnance-factory|10.790|78.770|Small-arms factory in Tamil Nadu.
c295-vadodara|Tata Aircraft Complex (C-295 FAL)|defence-industry|private|22.300|73.200|India's first private military aircraft final assembly line (2024).
brahmos-lucknow|BrahMos Integration & Testing Facility|defence-industry|private|26.750|80.880|Missile facility in the UP Defence Corridor (2025).
"""

sites = []
for line in RAW.strip().splitlines():
    id, name, branch, kind, lat, lon, blurb = line.split("|")
    sites.append(dict(id=id, name=name, branch=branch, kind=kind, lat=float(lat), lon=float(lon), blurb=blurb))
dump("military.json", sites)
print(len(sites), "sites")
