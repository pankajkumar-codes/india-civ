"""Districts created after the Census 2011 reference date (1 March 2011): (state, current name) ->
(year formed, parent district's current name, HQ town, optional extra note).

Years and parents follow the FLAME University "India State Stories" district change tables
(as mirrored in yashveeeeeeer/india-geodata, 1951-2024) and state gazette notifications for 2023-26 changes.
When a district was carved from several, the parent is the one that gave the largest share / the HQ.
"""

NEW = {
    # Andhra Pradesh: 2022 reorganisation (13 -> 26), 2025 additions
    ("AP", "Alluri Sitharama Raju"): ("2022", "Visakhapatnam", "Paderu", "Also took tribal mandals of East Godavari."),
    ("AP", "Anakapalli"): ("2022", "Visakhapatnam", "Anakapalli", None),
    ("AP", "Annamayya"): ("2022", "YSR Kadapa", "Rayachoti", "Also took parts of Chittoor."),
    ("AP", "Bapatla"): ("2022", "Guntur", "Bapatla", "Also took parts of Prakasam."),
    ("AP", "Dr. B. R. Ambedkar Konaseema"): ("2022", "East Godavari", "Amalapuram", None),
    ("AP", "Eluru"): ("2022", "West Godavari", "Eluru", "Eluru was West Godavari's old headquarters."),
    ("AP", "Kakinada"): ("2022", "East Godavari", "Kakinada", "Kakinada was East Godavari's old headquarters."),
    ("AP", "Markapuram"): ("2025", "Prakasam", "Markapur", "Recently created; boundaries follow the latest OSM mapping."),
    ("AP", "NTR"): ("2022", "Krishna", "Vijayawada", None),
    ("AP", "Nandyal"): ("2022", "Kurnool", "Nandyal", None),
    ("AP", "Palnadu"): ("2022", "Guntur", "Narasaraopet", None),
    ("AP", "Parvathipuram Manyam"): ("2022", "Vizianagaram", "Parvathipuram", "Also took parts of Srikakulam."),
    ("AP", "Polavaram"): ("2025", "Alluri Sitharama Raju", "Rampachodavaram", "Recently created; boundaries follow the latest OSM mapping."),
    ("AP", "Sri Sathya Sai"): ("2022", "Anantapuramu", "Puttaparthi", None),
    ("AP", "Tirupati"): ("2022", "Chittoor", "Tirupati", "Also took parts of Nellore."),
    # Arunachal Pradesh
    ("AR", "Bichom"): ("2024", "West Kameng", "Napangphung", None),
    ("AR", "Kamle"): ("2017", "Lower Subansiri", "Raga", "Also took parts of Upper Subansiri."),
    ("AR", "Keyi Panyor"): ("2024", "Lower Subansiri", "Yachuli", None),
    ("AR", "Kra Daadi"): ("2015", "Kurung Kumey", "Jamin", None),
    ("AR", "Lepa Rada"): ("2018", "Lower Siang", "Basar", None),
    ("AR", "Longding"): ("2012", "Tirap", "Longding", None),
    ("AR", "Lower Siang"): ("2017", "West Siang", "Likabali", "Also took parts of East Siang."),
    ("AR", "Namsai"): ("2014", "Lohit", "Namsai", None),
    ("AR", "Pakke-Kessang"): ("2018", "East Kameng", "Lemmi", None),
    ("AR", "Shi Yomi"): ("2018", "West Siang", "Tato", None),
    ("AR", "Siang"): ("2015", "West Siang", "Pangin", "Also took parts of East Siang."),
    # Assam
    ("AS", "Bajali"): ("2020", "Barpeta", "Pathsala", "Merged back into Barpeta on 31 Dec 2022 and restored as a full district by the Assam cabinet on 25 Aug 2023 (Business Standard, 26 Aug 2023)."),
    ("AS", "Biswanath"): ("2015", "Sonitpur", "Biswanath Chariali", "Merged back into Sonitpur on 31 Dec 2022 and restored as a full district by the Assam cabinet on 25 Aug 2023 (Business Standard, 26 Aug 2023)."),
    ("AS", "Charaideo"): ("2015", "Sivasagar", "Sonari", None),
    ("AS", "Hojai"): ("2015", "Nagaon", "Hojai", "Merged back into Nagaon on 31 Dec 2022 and restored as a full district by the Assam cabinet on 25 Aug 2023 (Business Standard, 26 Aug 2023)."),
    ("AS", "Majuli"): ("2016", "Jorhat", "Garamur", "India's first river-island district."),
    ("AS", "South Salmara-Mankachar"): ("2015", "Dhubri", "Hatsingimari", None),
    ("AS", "Tamulpur"): ("2022", "Baksa", "Tamulpur", "Merged back into Baksa on 31 Dec 2022 and restored as a full district by the Assam cabinet on 25 Aug 2023 (Business Standard, 26 Aug 2023)."),
    ("AS", "West Karbi Anglong"): ("2015", "Karbi Anglong", "Hamren", None),
    # Chhattisgarh
    ("CT", "Balod"): ("2012", "Durg", "Balod", None),
    ("CT", "Baloda Bazar"): ("2012", "Raipur", "Baloda Bazar", None),
    ("CT", "Balrampur"): ("2012", "Surguja", "Balrampur", "Full name Balrampur-Ramanujganj."),
    ("CT", "Bemetara"): ("2012", "Durg", "Bemetara", None),
    ("CT", "Gariaband"): ("2012", "Raipur", "Gariaband", None),
    ("CT", "Gaurela-Pendra-Marwahi"): ("2020", "Bilaspur", "Gaurela", None),
    ("CT", "Khairagarh-Chhuikhadan-Gandai"): ("2022", "Rajnandgaon", "Khairagarh", None),
    ("CT", "Kondagaon"): ("2012", "Bastar", "Kondagaon", None),
    ("CT", "Manendragarh-Chirimiri-Bharatpur"): ("2022", "Koriya", "Manendragarh", None),
    ("CT", "Mohla-Manpur-Ambagarh Chowki"): ("2022", "Rajnandgaon", "Mohla", None),
    ("CT", "Mungeli"): ("2012", "Bilaspur", "Mungeli", None),
    ("CT", "Sakti"): ("2022", "Janjgir-Champa", "Sakti", None),
    ("CT", "Sarangarh-Bilaigarh"): ("2022", "Raigarh", "Sarangarh", "Also took parts of Baloda Bazar."),
    ("CT", "Sukma"): ("2012", "Dantewada", "Sukma", None),
    ("CT", "Surajpur"): ("2012", "Surguja", "Surajpur", None),
    # Delhi (2012 reorganisation 9 -> 11; 2025 reorganisation to 13 aligned with municipal zones)
    ("DL", "South East Delhi"): ("2012", "South Delhi", "Defence Colony", "Delhi's districts were redrawn again in 2025."),
    ("DL", "Old Delhi"): ("2025", "Central Delhi", None, "Part of the 2025 redrawing of Delhi's districts to match municipal zones."),
    ("DL", "Central North Delhi"): ("2025", "North Delhi", None, "Part of the 2025 redrawing of Delhi's districts to match municipal zones."),
    ("DL", "Outer North Delhi"): ("2025", "North West Delhi", None, "Part of the 2025 redrawing of Delhi's districts to match municipal zones."),
    # Goa
    ("GA", "Kushavati"): ("2025", "South Goa", "Quepem", "Goa's third district, carved from South Goa's southern talukas."),
    # Gujarat
    ("GJ", "Aravalli"): ("2013", "Sabarkantha", "Modasa", None),
    ("GJ", "Botad"): ("2013", "Bhavnagar", "Botad", "Also took parts of Ahmedabad."),
    ("GJ", "Chhota Udaipur"): ("2013", "Vadodara", "Chhota Udaipur", None),
    ("GJ", "Devbhumi Dwarka"): ("2013", "Jamnagar", "Khambhalia", None),
    ("GJ", "Gir Somnath"): ("2013", "Junagadh", "Veraval", None),
    ("GJ", "Mahisagar"): ("2013", "Panchmahals", "Lunawada", "Also took parts of Kheda."),
    ("GJ", "Morbi"): ("2013", "Rajkot", "Morbi", "Also took parts of Jamnagar and Surendranagar."),
    ("GJ", "Vav-Tharad"): ("2025", "Banaskantha", "Tharad", None),
    # Haryana
    ("HR", "Charkhi Dadri"): ("2016", "Bhiwani", "Charkhi Dadri", None),
    ("HR", "Hansi"): ("2025", "Hisar", "Hansi", "Haryana's 23rd district, effective 22 Dec 2025 (The Tribune); no separate boundary in OSM yet (shown as a point)."),
    # Karnataka
    ("KA", "Vijayanagara"): ("2021", "Ballari", "Hosapete", None),
    # Ladakh (five districts announced by the MHA in Aug 2024; notified and inaugurated 29 Apr 2026, ladakh.gov.in)
    ("LA", "Changthang"): ("2026", "Leh", "Nyoma", "Announced Aug 2024, notified and inaugurated 29 Apr 2026; no separate boundary in OSM yet (shown as a point)."),
    ("LA", "Drass"): ("2026", "Kargil", "Drass", "Announced Aug 2024, notified and inaugurated 29 Apr 2026."),
    ("LA", "Nubra"): ("2026", "Leh", "Diskit", "Announced Aug 2024, notified and inaugurated 29 Apr 2026."),
    ("LA", "Sham"): ("2026", "Leh", "Khalsi", "Announced Aug 2024, notified and inaugurated 29 Apr 2026."),
    ("LA", "Sankoo"): (None, "Kargil", "Sankoo", "Listed by the Local Government Directory (district code 802) on 30 Nov 2026, after the five districts of Apr 2026; notification date not confirmed."),
    ("LA", "Zanskar"): ("2026", "Kargil", "Padum", "Announced Aug 2024, notified and inaugurated 29 Apr 2026."),
    # Maharashtra
    ("MH", "Palghar"): ("2014", "Thane", "Palghar", None),
    # Meghalaya
    ("ML", "East Jaintia Hills"): ("2012", "West Jaintia Hills", "Khliehriat", "Carved from the old Jaintia Hills district."),
    ("ML", "Eastern West Khasi Hills"): ("2021", "West Khasi Hills", "Mairang", None),
    ("ML", "North Garo Hills"): ("2012", "East Garo Hills", "Resubelpara", None),
    ("ML", "South West Garo Hills"): ("2012", "West Garo Hills", "Ampati", None),
    ("ML", "South West Khasi Hills"): ("2012", "West Khasi Hills", "Mawkyrwat", None),
    # Manipur (Dec 2016)
    ("MN", "Jiribam"): ("2016", "Imphal East", "Jiribam", None),
    ("MN", "Kakching"): ("2016", "Thoubal", "Kakching", None),
    ("MN", "Kamjong"): ("2016", "Ukhrul", "Kamjong", None),
    ("MN", "Kangpokpi"): ("2016", "Senapati", "Kangpokpi", None),
    ("MN", "Noney"): ("2016", "Tamenglong", "Noney", None),
    ("MN", "Pherzawl"): ("2016", "Churachandpur", "Pherzawl", None),
    ("MN", "Tengnoupal"): ("2016", "Chandel", "Tengnoupal", None),
    # Madhya Pradesh
    ("MP", "Agar Malwa"): ("2013", "Shajapur", "Agar", None),
    ("MP", "Maihar"): ("2023", "Satna", "Maihar", None),
    ("MP", "Mauganj"): ("2023", "Rewa", "Mauganj", None),
    ("MP", "Niwari"): ("2018", "Tikamgarh", "Niwari", None),
    ("MP", "Pandhurna"): ("2023", "Chhindwara", "Pandhurna", None),
    # Mizoram (notified 2019)
    ("MZ", "Hnahthial"): ("2019", "Lunglei", "Hnahthial", None),
    ("MZ", "Khawzawl"): ("2019", "Champhai", "Khawzawl", None),
    ("MZ", "Saitual"): ("2019", "Aizawl", "Saitual", None),
    # Nagaland
    ("NL", "Chümoukedima"): ("2021", "Dimapur", "Chümoukedima", None),
    ("NL", "Meluri"): ("2024", "Phek", "Meluri", None),
    ("NL", "Niuland"): ("2021", "Dimapur", "Niuland", None),
    ("NL", "Noklak"): ("2017", "Tuensang", "Noklak", None),
    ("NL", "Shamator"): ("2022", "Tuensang", "Shamator", None),
    ("NL", "Tseminyü"): ("2021", "Kohima", "Tseminyü", None),
    # Punjab (Pathankot and Fazilka were notified in July 2011, after the Census reference date)
    ("PB", "Fazilka"): ("2011", "Firozpur", "Fazilka", None),
    ("PB", "Malerkotla"): ("2021", "Sangrur", "Malerkotla", None),
    ("PB", "Pathankot"): ("2011", "Gurdaspur", "Pathankot", None),
    # Rajasthan (Aug 2023: 17 new districts; Dec 2024: 9 of them abolished, these 8 kept)
    ("RJ", "Balotra"): ("2023", "Barmer", "Balotra", None),
    ("RJ", "Beawar"): ("2023", "Ajmer", "Beawar", "Also took parts of Pali, Bhilwara and Rajsamand."),
    ("RJ", "Deeg"): ("2023", "Bharatpur", "Deeg", None),
    ("RJ", "Didwana-Kuchaman"): ("2023", "Nagaur", "Didwana", None),
    ("RJ", "Khairthal-Tijara"): ("2023", "Alwar", "Khairthal", None),
    ("RJ", "Kotputli-Behror"): ("2023", "Jaipur", "Kotputli", "Also took parts of Alwar."),
    ("RJ", "Phalodi"): ("2023", "Jodhpur", "Phalodi", None),
    ("RJ", "Salumbar"): ("2023", "Udaipur", "Salumbar", None),
    # Sikkim (2021)
    ("SK", "Pakyong"): ("2021", "Gangtok", "Pakyong", None),
    ("SK", "Soreng"): ("2021", "Gyalshing", "Soreng", None),
    # Telangana (Oct 2016 reorganisation 10 -> 31; 2019 -> 33)
    ("TG", "Bhadradri Kothagudem"): ("2016", "Khammam", "Kothagudem", None),
    ("TG", "Hanumakonda"): ("2016", "Warangal", "Hanamkonda", "Formed as Warangal Urban in 2016, renamed Hanumakonda in 2021."),
    ("TG", "Jagtial"): ("2016", "Karimnagar", "Jagtial", None),
    ("TG", "Jangaon"): ("2016", "Warangal", "Jangaon", "Also took parts of Nalgonda."),
    ("TG", "Jayashankar Bhupalapally"): ("2016", "Warangal", "Bhupalpally", "Also took parts of Karimnagar."),
    ("TG", "Jogulamba Gadwal"): ("2016", "Mahabubnagar", "Gadwal", None),
    ("TG", "Kamareddy"): ("2016", "Nizamabad", "Kamareddy", None),
    ("TG", "Kumuram Bheem Asifabad"): ("2016", "Adilabad", "Asifabad", None),
    ("TG", "Mahabubabad"): ("2016", "Warangal", "Mahabubabad", "Also took parts of Khammam."),
    ("TG", "Mancherial"): ("2016", "Adilabad", "Mancherial", None),
    ("TG", "Medchal-Malkajgiri"): ("2016", "Ranga Reddy", "Shamirpet", None),
    ("TG", "Mulugu"): ("2019", "Jayashankar Bhupalapally", "Mulugu", None),
    ("TG", "Nagarkurnool"): ("2016", "Mahabubnagar", "Nagarkurnool", None),
    ("TG", "Narayanpet"): ("2019", "Mahabubnagar", "Narayanpet", None),
    ("TG", "Nirmal"): ("2016", "Adilabad", "Nirmal", None),
    ("TG", "Peddapalli"): ("2016", "Karimnagar", "Peddapalli", None),
    ("TG", "Rajanna Sircilla"): ("2016", "Karimnagar", "Sircilla", None),
    ("TG", "Sangareddy"): ("2016", "Medak", "Sangareddy", "Sangareddy was Medak district's old headquarters."),
    ("TG", "Siddipet"): ("2016", "Medak", "Siddipet", "Also took parts of Karimnagar and Warangal."),
    ("TG", "Suryapet"): ("2016", "Nalgonda", "Suryapet", None),
    ("TG", "Vikarabad"): ("2016", "Ranga Reddy", "Vikarabad", None),
    ("TG", "Wanaparthy"): ("2016", "Mahabubnagar", "Wanaparthy", None),
    ("TG", "Yadadri Bhuvanagiri"): ("2016", "Nalgonda", "Bhongir", None),
    # Tamil Nadu
    ("TN", "Chengalpattu"): ("2019", "Kanchipuram", "Chengalpattu", None),
    ("TN", "Kallakurichi"): ("2019", "Viluppuram", "Kallakurichi", None),
    ("TN", "Mayiladuthurai"): ("2020", "Nagapattinam", "Mayiladuthurai", None),
    ("TN", "Ranipet"): ("2019", "Vellore", "Ranipet", None),
    ("TN", "Tenkasi"): ("2019", "Tirunelveli", "Tenkasi", None),
    ("TN", "Tirupattur"): ("2019", "Vellore", "Tirupattur", None),
    # Tripura (2012)
    ("TR", "Gomati"): ("2012", "South Tripura", "Udaipur", None),
    ("TR", "Khowai"): ("2012", "West Tripura", "Khowai", None),
    ("TR", "Sipahijala"): ("2012", "West Tripura", "Bishramganj", None),
    ("TR", "Unakoti"): ("2012", "North Tripura", "Kailashahar", None),
    # Uttar Pradesh
    ("UP", "Amethi"): ("2010", "Sultanpur", "Gauriganj", "Created in 2010 (as Chhatrapati Shahuji Maharaj Nagar), briefly abolished and restored in 2012; not a separate district in Census 2011 tables."),
    ("UP", "Hapur"): ("2011", "Ghaziabad", "Hapur", "Created Sept 2011, after the Census reference date."),
    ("UP", "Sambhal"): ("2011", "Moradabad", "Bahjoi", "Created Sept 2011; also took parts of Badaun."),
    ("UP", "Shamli"): ("2011", "Muzaffarnagar", "Shamli", "Created Sept 2011, after the Census reference date."),
    # West Bengal
    ("WB", "Alipurduar"): ("2014", "Jalpaiguri", "Alipurduar", None),
    ("WB", "Jhargram"): ("2017", "Paschim Medinipur", "Jhargram", None),
    ("WB", "Kalimpong"): ("2017", "Darjeeling", "Kalimpong", None),
    ("WB", "Paschim Bardhaman"): ("2017", "Purba Bardhaman", "Asansol", "Carved from the old Bardhaman district (Purba Bardhaman kept the Bardhaman HQ)."),
}

# Census 2011 districts that lost a large part of their 2011 territory to districts above, for a dataNote.
# Built automatically from NEW (any parent listed there).

# Extra data notes for districts whose extent differs from a single OSM polygon or Census 2011 district
DATA_NOTES = {
    ("AR", "Papum Pare"): "Includes Itanagar Capital Complex (Itanagar and Naharlagun), which the Local Government Directory (read 30 Nov 2026) does not list as a separate district.",
    ("PY", "Puducherry"): "The Local Government Directory (read 30 Nov 2026) counts Mahe and Yanam as sub-districts of Puducherry district, so they are part of it here. Its area, NFHS-5 and groundwater figures are for the Puducherry region only.",
}

# Where walking the parent chain gives the wrong Census 2011 district (territory came from elsewhere)
ROOT_2011 = {
    ("AP", "Polavaram"): "East Godavari",   # Rampachodavaram/Chintoor agency areas were in East Godavari in 2011
}
