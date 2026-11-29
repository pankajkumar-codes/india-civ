import json
import os
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "states.json")
# id, name, capital, type, pop2011, popEst2024, area, gsdp INR lakh crore (2023-24, approx), literacy, sexRatio, rain mm, languages, urban%, motto
S = [
 ("AP","Andhra Pradesh","Amaravati","state",49577103,53500000,162968,14.4,67.4,997,950,["Telugu","Urdu"],29.4,"Rice deltas, chilli yards and a new capital rising."),
 ("AR","Arunachal Pradesh","Itanagar","state",1383727,1600000,83743,0.37,65.4,938,2780,["Nyishi","Adi","Hindi","English"],22.9,"First light of the nation falls on these ridges."),
 ("AS","Assam","Dispur","state",31205576,36000000,78438,5.7,72.2,958,2300,["Assamese","Bengali","Bodo"],14.1,"Where the Brahmaputra brews the world's morning cup."),
 ("BR","Bihar","Patna","state",104099452,130000000,94163,8.5,61.8,918,1100,["Hindi","Maithili","Bhojpuri","Urdu"],11.3,"Cradle of empires, seat of ancient learning."),
 ("CT","Chhattisgarh","Raipur","state",25545198,30500000,135192,5.1,70.3,991,1300,["Hindi","Chhattisgarhi"],23.2,"Rice in the plains, iron and coal beneath the forests."),
 ("GA","Goa","Panaji","state",1458545,1600000,3702,1.0,88.7,973,3000,["Konkani","Marathi"],62.2,"Small shore, big horizons."),
 ("GJ","Gujarat","Gandhinagar","state",60439692,72000000,196244,24.6,78.0,919,830,["Gujarati"],42.6,"A coastline of commerce and a mind for enterprise."),
 ("HR","Haryana","Chandigarh","state",25351462,30500000,44212,10.9,75.6,879,550,["Hindi","Haryanvi","Punjabi"],34.9,"Granary fields wrapped around glass towers."),
 ("HP","Himachal Pradesh","Shimla","state",6864602,7500000,55673,2.1,82.8,972,1250,["Hindi","Pahari"],10.0,"Orchards, snowlines and rivers born of glaciers."),
 ("JH","Jharkhand","Ranchi","state",32988134,40000000,79716,4.6,66.4,948,1300,["Hindi","Santali","Khortha"],24.1,"Forest land with a furnace for a heart."),
 ("KA","Karnataka","Bengaluru","state",61095297,68000000,191791,25.0,75.4,973,1150,["Kannada"],38.7,"Code, coffee and the stones of Vijayanagara."),
 ("KL","Kerala","Thiruvananthapuram","state",33406061,35800000,38852,11.5,94.0,1084,3050,["Malayalam"],47.7,"Spice coast of letters and backwaters."),
 ("MP","Madhya Pradesh","Bhopal","state",72626809,87000000,308252,13.6,69.3,931,1100,["Hindi"],27.6,"The heartland, where tigers walk among temples."),
 ("MH","Maharashtra","Mumbai","state",112374333,128000000,307713,40.4,82.3,929,1180,["Marathi","Hindi"],45.2,"Deccan forts guard the nation's treasury."),
 ("MN","Manipur","Imphal","state",2855794,3200000,22327,0.46,76.9,985,1880,["Meitei (Manipuri)"],29.2,"A jewelled valley ringed by blue hills."),
 ("ML","Meghalaya","Shillong","state",2966889,3400000,22429,0.47,74.4,989,2820,["Khasi","Garo","English"],20.1,"Home of the clouds and bridges that grow."),
 ("MZ","Mizoram","Aizawl","state",1097206,1250000,21081,0.33,91.3,976,2500,["Mizo","English"],52.1,"Ridge-top towns above bamboo seas."),
 ("NL","Nagaland","Kohima","state",1978502,2200000,16579,0.37,79.6,931,1880,["English","Nagamese","Ao","Sumi"],28.9,"Sixteen tribes, one hornbill's call."),
 ("OR","Odisha","Bhubaneswar","state",41974218,46500000,155707,8.0,72.9,979,1450,["Odia"],16.7,"Temple spires above a coast of ore and ports."),
 ("PB","Punjab","Chandigarh","state",27743338,31000000,50362,7.4,75.8,895,600,["Punjabi"],37.5,"Five rivers, one golden harvest."),
 ("RJ","Rajasthan","Jaipur","state",68548437,81000000,342239,15.3,66.1,928,530,["Hindi","Rajasthani"],24.9,"Forts of sandstone, fields of sun."),
 ("SK","Sikkim","Gangtok","state",610577,700000,7096,0.47,81.4,890,2740,["Nepali","Sikkimese","Lepcha"],25.2,"Organic slopes beneath the third-highest peak."),
 ("TN","Tamil Nadu","Chennai","state",72147030,77000000,130060,27.2,80.1,996,950,["Tamil"],48.4,"Towering gopurams and humming assembly lines."),
 ("TG","Telangana","Hyderabad","state",35003674,38500000,112077,14.6,66.5,988,900,["Telugu","Urdu"],38.9,"Deccan pearls turned into silicon."),
 ("TR","Tripura","Agartala","state",3673917,4200000,10486,0.8,87.2,960,2200,["Bengali","Kokborok"],26.2,"Palaces, rubber groves and border bazaars."),
 ("UP","Uttar Pradesh","Lucknow","state",199812341,241000000,240928,25.5,67.7,912,950,["Hindi","Urdu"],22.3,"The Ganga plain that feeds and moves a nation."),
 ("UT","Uttarakhand","Dehradun","state",10086292,11800000,53483,3.5,78.8,963,1500,["Hindi","Garhwali","Kumaoni"],30.2,"Where sacred rivers leave the snows."),
 ("WB","West Bengal","Kolkata","state",91276115,100000000,88752,17.0,76.3,950,1750,["Bengali"],31.9,"Poetry on the delta, tea on the hills."),
 ("AN","Andaman and Nicobar Islands","Sri Vijaya Puram","ut",380581,400000,8249,0.13,86.6,876,2900,["Hindi","Bengali","Tamil","Telugu"],37.7,"Emerald islands guarding the eastern sea."),
 ("CH","Chandigarh","Chandigarh","ut",1055450,1250000,114,0.55,86.0,818,1100,["Hindi","Punjabi"],97.3,"A modernist grid beneath the Shivaliks."),
 ("DH","Dadra and Nagar Haveli and Daman and Diu","Daman","ut",586956,750000,603,0.45,80.8,706,2200,["Gujarati","Hindi","Marathi"],58.5,"Old Portuguese shores, new factory floors."),
 ("DL","Delhi","New Delhi","ut",16787941,22000000,1484,11.1,86.2,868,790,["Hindi","Punjabi","Urdu"],97.5,"Seven cities layered into one capital."),
 ("JK","Jammu and Kashmir","Srinagar (summer), Jammu (winter)","ut",12267013,14000000,42241,2.4,67.0,892,1100,["Kashmiri","Dogri","Urdu","Hindi"],27.5,"Saffron valleys under Himalayan crowns."),
 ("LA","Ladakh","Leh","ut",274289,300000,59146,0.07,74.2,750,100,["Ladakhi","Purgi","Hindi"],22.6,"A cold desert on the roof of the nation."),
 ("LD","Lakshadweep","Kavaratti","ut",64473,70000,30,0.02,91.8,946,1600,["Malayalam","Jeseri","Mahl"],78.1,"Thirty-six coral jewels in a turquoise sea."),
 ("PY","Puducherry","Puducherry","ut",1247953,1700000,479,0.48,85.8,1037,1200,["Tamil","Malayalam","Telugu","French"],68.3,"Boulevards of a French past by the Bay of Bengal."),
]
EST = {"DH","LD","LA","AN"}
out = []
for (i,n,c,t,p,pe,a,g,lit,sr,rain,langs,u,m) in S:
    usd = round(g*1e12/83/1e9, 1)
    if usd < 1: usd = round(g*1e12/83/1e9, 2)
    out.append({"id":i,"name":n,"capital":c,"type":t,"population":p,"populationEst2024":pe,"areaKm2":a,
        "gsdpUsdBn":usd,"gsdpYear":"2023-24 (est.)" if i in EST else "2023-24",
        "perCapitaUsd":int(round(usd*1e9/pe,-1)),"literacy":lit,"sexRatio":sr,"rainfallMm":rain,
        "languages":langs,"urbanPct":u,"motto":m})
json.dump(out, open(OUT,"w"), ensure_ascii=False, indent=1)
print(len(out))
