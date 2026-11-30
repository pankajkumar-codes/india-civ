import json, re
import os
D = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "")
def slug(s): return re.sub(r"[^a-z0-9]+","-",s.lower()).strip("-")

# ---------------- WONDERS ----------------
W = [
("taj-mahal","Taj Mahal",27.175,78.042,"monument","1631–1648 (complex 1653)","A white-marble mausoleum whose domes seem to float above the Yamuna at dawn."),
("red-fort","Red Fort",28.656,77.241,"fort","1648","Shah Jahan's red sandstone citadel, from whose ramparts the nation's leader speaks every Independence Day."),
("qutub-minar","Qutub Minar",28.524,77.185,"monument","c. 1220","A fluted red-sandstone victory tower rising 73 m over the ruins of Delhi's first sultanate."),
("humayuns-tomb","Humayun's Tomb",28.593,77.251,"monument","1570","A garden tomb that rehearsed, a lifetime earlier, the ideas later perfected at the Taj."),
("india-gate","India Gate",28.6129,77.2295,"monument","1931","A 42 m sandstone war memorial arch at the head of Kartavya Path, carved with the names of soldiers of the First World War."),
("lotus-temple","Lotus Temple",28.553,77.259,"modern","1986","Twenty-seven marble petals open to welcome worshippers of every faith in silence."),
("hampi","Group of Monuments at Hampi",15.335,76.462,"monument","14th-16th c.","Boulder-strewn ruins of Vijayanagara, once among the richest cities in the world."),
("konark","Konark Sun Temple",19.887,86.095,"temple","c. 1250","The Sun god's stone chariot, its carved wheels still telling the time by shadow."),
("khajuraho","Khajuraho Temples",24.852,79.922,"temple","c. 950-1050","Chandela temples whose sandstone walls teem with dancers, deities and lovers."),
("ajanta","Ajanta Caves",20.552,75.700,"monument","2nd c. BCE-6th c. CE","A horseshoe of rock-cut monasteries holding some of the finest ancient murals in Asia."),
("ellora","Ellora Caves",20.026,75.179,"temple","6th-10th c.","Buddhist, Hindu and Jain shrines carved side by side, crowned by the monolithic Kailasa temple."),
("golden-temple","Harmandir Sahib (Golden Temple)",31.620,74.876,"temple","1604","A gilded sanctum mirrored in a sacred pool, whose kitchen feeds all comers for free."),
("meenakshi","Meenakshi Amman Temple",9.919,78.119,"temple","16th-17th c.","Fourteen painted gopurams crowded with thousands of sculpted figures tower over Madurai."),
("brihadeeswarar","Brihadeeswarar Temple",10.783,79.132,"temple","1010","Rajaraja Chola's granite temple, its 66 m vimana topped by a single massive capstone."),
("sanchi","Sanchi Stupa",23.479,77.740,"monument","3rd c. BCE","Ashoka's great hemispherical stupa, guarded by gateways carved with the Buddha's story."),
("mahabodhi","Mahabodhi Temple",24.696,84.991,"temple","5th-6th c.","The brick spire marking the place where the Buddha found enlightenment."),
("nalanda","Nalanda Mahavihara",25.137,85.443,"monument","5th c.","Red-brick ruins of a monastic university that drew scholars from across Asia."),
("jaisalmer-fort","Jaisalmer Fort",26.913,70.912,"fort","1156","A honey-coloured fortress rising from the Thar, still home to thousands of residents."),
("amber-fort","Amber Fort",26.985,75.851,"fort","1592","A hilltop palace-fort of mirrored halls overlooking Maota Lake."),
("chittorgarh-fort","Chittorgarh Fort",24.887,74.646,"fort","7th-15th c.","A vast plateau fortress, symbol of Rajput valour and sacrifice."),
("kumbhalgarh","Kumbhalgarh Fort",25.149,73.585,"fort","15th c.","Its 36 km of ramparts snake over the Aravalli crests."),
("hawa-mahal","Hawa Mahal",26.924,75.827,"monument","1799","A honeycomb facade of 953 windows that let royal women watch the street unseen."),
("jantar-mantar","Jantar Mantar, Jaipur",26.925,75.824,"monument","1734","Giant masonry instruments built to track the sky with the naked eye."),
("mysore-palace","Mysore Palace",12.305,76.655,"monument","1912","An Indo-Saracenic palace lit by tens of thousands of bulbs during Dasara."),
("gateway-of-india","Gateway of India",18.922,72.835,"monument","1924","A basalt arch on Mumbai's waterfront, built to greet arrivals by sea."),
("bandra-worli-sea-link","Bandra-Worli Sea Link",19.036,72.817,"modern","2009","A cable-stayed bridge that carries eight lanes of traffic across Mahim Bay, linking Bandra to Worli."),
("cst-mumbai","Chhatrapati Shivaji Maharaj Terminus",18.940,72.835,"modern","1888","A Gothic-revival railway palace that still handles millions of commuters."),
("elephanta","Elephanta Caves",18.963,72.931,"temple","5th-6th c.","An island cave temple whose three-faced Shiva gazes out of the rock."),
("victoria-memorial","Victoria Memorial",22.545,88.343,"monument","1921","A white marble museum-palace set in gardens in the heart of Kolkata."),
("howrah-bridge","Howrah Bridge",22.585,88.347,"modern","1943","A riveted steel cantilever carrying a river of people over the Hooghly."),
("statue-of-unity","Statue of Unity",21.838,73.719,"modern","2018","At 182 m, the tallest statue on Earth, facing the Sardar Sarovar Dam."),
("charminar","Charminar",17.362,78.475,"monument","1591","Four minarets marking the founding heart of Hyderabad's old city."),
("golconda","Golconda Fort",17.383,78.401,"fort","16th c.","A granite hill fortress once famed for the diamonds traded at its gates."),
("rani-ki-vav","Rani ki Vav",23.859,72.102,"monument","11th c.","An inverted temple of a stepwell, descending seven storeys of carved stone."),
("champaner","Champaner-Pavagadh",22.486,73.537,"monument","15th-16th c.","A sultanate city frozen in time beneath a sacred hill."),
("somnath","Somnath Temple",20.888,70.401,"temple","1951","A shore temple rebuilt many times; tradition holds there is no land between it and Antarctica."),
("dwarkadhish","Dwarkadhish Temple",22.238,68.968,"temple","16th c.","A five-storey spire marking Krishna's legendary kingdom by the sea."),
("kedarnath","Kedarnath Temple",30.735,79.067,"temple","8th c. (trad.)","A stone shrine standing at 3,583 m beneath snow peaks."),
("vaishno-devi","Vaishno Devi Shrine",33.030,74.949,"temple",None,"A cave shrine in the Trikuta hills reached by a long pilgrim trail."),
("rameswaram","Ramanathaswamy Temple",9.288,79.317,"temple","12th-17th c.","Its pillared corridors are among the longest of any Hindu temple."),
("shore-temple","Shore Temple, Mamallapuram",12.617,80.199,"temple","8th c.","A Pallava granite temple braving the surf of the Bay of Bengal."),
("jagannath-puri","Jagannath Temple, Puri",19.805,85.818,"temple","12th c.","Home of the deities who ride giant chariots through the streets each summer."),
("gol-gumbaz","Gol Gumbaz",16.830,75.736,"monument","1656","A colossal dome whose whispering gallery repeats every sound several times."),
("fatehpur-sikri","Fatehpur Sikri",27.094,77.661,"fort","1571-1585","Akbar's red sandstone capital, abandoned within a generation."),
("bhimbetka","Bhimbetka Rock Shelters",22.938,77.613,"monument","Prehistoric","Rock shelters painted by humans over tens of thousands of years."),
("shravanabelagola","Gommateshwara, Shravanabelagola",12.854,76.484,"monument","983","A 17 m monolith of the Jain saint Bahubali atop a granite hill."),
("tawang-monastery","Tawang Monastery",27.588,91.858,"temple","1681","A hilltop gompa looking over the Tawang valley near the Himalayan crest."),
("kaziranga","Kaziranga National Park",26.58,93.17,"natural","1908","Floodplain grasslands sheltering most of the world's one-horned rhinos."),
("sundarbans","Sundarbans",21.95,88.90,"natural",None,"The world's largest mangrove delta, ruled by swimming tigers."),
("valley-of-flowers","Valley of Flowers",30.73,79.60,"natural",None,"An alpine meadow that erupts in colour each monsoon."),
("nanda-devi","Nanda Devi",30.376,79.971,"natural",None,"India's highest peak wholly within its borders, ringed by a sanctuary."),
("kanchenjunga","Kangchenjunga",27.703,88.147,"natural",None,"The third-highest mountain on Earth, revered as Sikkim's guardian deity."),
("dal-lake","Dal Lake",34.11,74.87,"natural",None,"A mirror of floating gardens and carved houseboats in Srinagar."),
("pangong","Pangong Tso",33.95,78.45,"natural",None,"A high-altitude lake that shifts between turquoise and deep blue."),
("living-root-bridges","Living Root Bridges",25.24,91.67,"natural",None,"Bridges grown from rubber-fig roots, trained across streams over generations."),
("rann-of-kutch","Great Rann of Kutch",23.85,69.80,"natural",None,"A salt desert that turns into a shining white sea under the full moon."),
("gir","Gir Forest",21.13,70.82,"natural","1965","The last stronghold of the Asiatic lion."),
("chilika","Chilika Lake",19.72,85.32,"natural",None,"India's largest coastal lagoon, winter home to vast flocks of migratory birds."),
("loktak","Loktak Lake",24.55,93.80,"natural",None,"A lake of floating islands, home to the world's only floating national park."),
("dudhsagar","Dudhsagar Falls",15.318,74.314,"natural",None,"A four-tiered 'sea of milk' pouring past a railway viaduct."),
("jog-falls","Jog Falls",14.229,74.812,"natural",None,"The Sharavathi plunges about 253 m in four great columns."),
("western-ghats","Western Ghats (Silent Valley)",11.08,76.43,"natural",None,"An ancient rainforest spine older than the Himalaya, rich in life found nowhere else."),
]
# added after the first build (fact-check rounds 1-2 and later), folded back in Nov 2026 so a rebuild keeps them
W += [
('agra-fort', 'Agra Fort', 27.18, 78.021, 'fort', '1565-1573', "Akbar's red sandstone citadel on the Yamuna, later filled with Shah Jahan's marble pavilions."),
('churches-of-goa', 'Churches and Convents of Goa', 15.501, 73.912, 'monument', '16th-17th c.', "Baroque churches of Old Goa, among them the basilica that keeps St Francis Xavier's relics."),
('pattadakal', 'Group of Monuments at Pattadakal', 15.948, 75.816, 'temple', '7th-8th c.', 'Chalukya temples on the Malaprabha where northern and southern spires rise side by side.'),
('darjeeling-railway', 'Darjeeling Himalayan Railway', 26.982, 88.257, 'modern', '1881', 'A toy train that loops and zigzags up to Ghum, part of the Mountain Railways of India.'),
('capitol-complex', 'Capitol Complex, Chandigarh', 30.759, 76.807, 'modern', '1950s-1960s', "Le Corbusier's concrete assembly, court and secretariat set against the Shivalik foothills."),
('ahmedabad-old-city', 'Historic City of Ahmedabad', 23.024, 72.581, 'monument', '1411', "A walled sultanate city of carved pols, stepwells and mosques: India's first World Heritage City."),
('ramappa', 'Ramappa Temple', 18.259, 79.943, 'temple', '1213', 'A Kakatiya temple of sculpted bracket-figures, built with bricks light enough to float.'),
('dholavira', 'Dholavira', 23.887, 70.213, 'monument', 'c. 3000-1500 BCE', 'A Harappan city on an island in the Rann, with reservoirs cut into the rock.'),
('santiniketan', 'Santiniketan', 23.68, 87.685, 'monument', '1901', "Tagore's open-air school and university, where classes still meet under the trees."),
('hoysala-belur', 'Hoysala Temples of Belur and Halebidu', 13.162, 75.86, 'temple', '12th-13th c.', 'Star-shaped soapstone temples carved as finely as ivory.'),
('charaideo-moidams', 'Moidams of Charaideo', 26.94, 94.87, 'monument', '13th-19th c.', 'Grassy burial mounds of the Ahom kings, the pyramids of the Brahmaputra valley.'),
('maratha-forts', 'Maratha Military Landscapes (Raigad)', 18.234, 73.441, 'fort', '17th c.', 'Raigad leads a chain of twelve Maratha hill and sea forts, from the Sahyadri to Gingee.'),
('keoladeo', 'Keoladeo National Park', 27.159, 77.523, 'natural', '1982', 'A man-made wetland near Bharatpur that fills each winter with thousands of migratory birds.'),
('manas', 'Manas National Park', 26.75, 90.95, 'natural', '1990', 'Foothill forest and grassland on the Bhutan border, home to golden langurs and pygmy hogs.'),
('great-himalayan-np', 'Great Himalayan National Park', 31.75, 77.55, 'natural', '1984', 'Roadless Himalayan valleys of Kullu where western tragopans and blue sheep roam.'),
# Sarnath: inscribed as India's 45th World Heritage property on 25 Jul 2026 (UNESCO). Coordinates as in history.json.
('sarnath', 'Sarnath', 25.381, 83.024, 'monument', None, 'The deer park outside Varanasi where the Buddha first taught; its stupas and monastery ruins became India\'s 45th World Heritage Site in July 2026.'),
]
wonders = [dict(id=i,name=n,lat=la,lon=lo,kind=k,**({"year":y} if y else {}),blurb=b) for i,n,la,lo,k,y,b in W]

# ---------------- RESOURCES ----------------
R = {
"coal":[("Jharia",23.75,86.42),("Raniganj",23.62,87.13),("Korba",22.40,82.60),("Talcher",20.95,85.20),("Singrauli",24.15,82.60),
  ("Bokaro",23.78,85.95),("North Karanpura",23.80,85.20),("Ib Valley",21.85,83.90),("Wardha Valley",19.98,79.25),
  ("Singareni",17.55,80.62),("Neyveli lignite",11.55,79.48),("Mand-Raigarh",22.15,83.30),("Rajmahal",24.90,87.40),("Makum",27.30,95.70)],
"iron":[("Bailadila",18.65,81.22),("Joda-Barbil",22.03,85.40),("Sandur-Bellary",15.08,76.55),("North Goa",15.60,74.00),
  ("Noamundi",22.16,85.53),("Dalli-Rajhara",20.58,81.08),("Chiria",22.30,85.28),("Surjagarh",19.78,80.25)],
"bauxite":[("Panchpatmali",18.82,82.95),("Lohardaga",23.43,84.68),("Amarkantak",22.67,81.75),("Radhanagari",16.40,73.98),
  ("Mainpat",22.80,83.30),("Kutch",23.40,68.90),("Gandhamardan",20.95,82.80)],
"oil":[("Mumbai High",19.30,71.30),("Digboi",27.38,95.62),("Duliajan",27.36,95.32),("Mangala (Barmer)",25.93,71.45),
  ("Ankleshwar",21.62,73.00),("Kalol-Mehsana",23.25,72.45),("Cauvery Basin",10.90,79.75),("Geleki (Sivasagar)",26.85,94.85)],
"gas":[("KG-D6",16.15,82.45),("Tripura gas fields",23.75,91.50),("Bassein",19.80,72.10),("Jaisalmer gas",26.70,70.40),("Tapti-Daman",20.80,72.20)],
"tea":[("Jorhat",26.70,94.15),("Dibrugarh",27.40,94.95),("Tinsukia",27.50,95.35),("Sonitpur",26.70,92.90),("Darjeeling",27.00,88.25),
  ("Dooars",26.75,89.10),("Nilgiris",11.35,76.80),("Munnar",10.10,77.05),("Valparai",10.33,76.95),("Cachar",24.80,92.90),("Kangra",32.10,76.50)],
"coffee":[("Kodagu",12.42,75.75),("Chikkamagaluru",13.32,75.78),("Wayanad",11.68,76.13),("Araku Valley",18.33,82.87),
  ("Sakleshpur",12.95,75.78),("Yercaud",11.78,78.21)],
"spices":[("Idukki cardamom",9.85,77.10),("Malabar pepper",11.40,75.95),("Guntur chilli",16.30,80.30),("Erode turmeric",11.35,77.70),
  ("Unjha cumin",23.80,72.40),("Byadgi chilli",14.67,75.48),("Kumily cardamom",9.60,77.17),("Nizamabad turmeric",18.70,78.10),("Sikkim large cardamom",27.40,88.45)],
"cotton":[("Yavatmal",20.40,78.12),("Akola",20.75,76.90),("Saurashtra",22.10,71.20),("Surendranagar",22.72,71.65),("Adilabad",19.67,78.53),
  ("Malwa (Bathinda)",30.10,74.95),("Sirsa",29.53,75.03),("Khargone",21.82,75.60),("Raichur",16.20,77.36)],
"rice":[("Cauvery Delta",10.80,79.30),("Godavari Delta",16.70,81.90),("Krishna Delta",16.20,81.00),("Bardhaman",23.25,87.85),
  ("Mahanadi Delta",20.35,86.20),("Chhattisgarh Plains",21.00,81.80),("Kuttanad",9.40,76.40),("Sangrur",30.25,75.85),
  ("Karnal basmati",29.69,76.98),("Nalgonda",17.05,79.25),("Eastern UP",26.70,83.50),("Rohtas",24.95,84.05),("Nagaon",26.35,92.70)],
"wheat":[("Ludhiana",30.85,75.80),("Patiala",30.30,76.20),("Kaithal",29.80,76.40),("Meerut",29.00,77.50),("Shahjahanpur",27.88,79.90),
  ("Sehore (Sharbati)",23.20,77.08),("Vidisha",23.52,77.80),("Ganganagar",29.80,73.80),("Kota plains",25.00,75.90)],
"sugarcane":[("Muzaffarnagar",29.47,77.70),("Kolhapur",16.70,74.30),("Pravara (Ahilyanagar)",19.57,74.47),("Bijnor",29.37,78.13),
  ("Lakhimpur Kheri",27.95,80.78),("Belagavi",16.20,74.80),("Mandya",12.52,76.90),("Bardoli",21.12,73.11),("Baramati",18.15,74.58)],
"jute":[("Hooghly",22.90,88.40),("Nadia",23.40,88.50),("Murshidabad",24.15,88.27),("Cooch Behar",26.30,89.45),("Purnia",25.80,87.50),("Goalpara",26.17,90.62)],
"rubber":[("Kottayam",9.58,76.55),("Pathanamthitta",9.26,76.78),("Kanyakumari",8.35,77.30),("Tripura",23.60,91.40)],
"diamonds":[("Panna (Majhgawan)",24.75,80.05),("Bunder (Chhatarpur)",24.40,79.30)],
"gold":[("Kolar",12.95,78.27),("Hutti",16.20,76.65),("Ramagiri",14.30,77.50),("Jonnagiri",15.10,77.68)],
"marble":[("Makrana",27.04,74.72),("Rajsamand",25.07,73.88),("Kishangarh",26.58,74.86),("Katni",23.83,80.39)],
"uranium":[("Jaduguda",22.65,86.35),("Tummalapalle",14.33,78.25),("Domiasiat",25.38,91.38)],
"fish":[("Veraval",20.90,70.35),("Porbandar",21.64,69.60),("Ratnagiri",16.95,73.25),("Malvan",16.06,73.47),("Goa",15.25,73.92),
  ("Mangaluru",12.85,74.80),("Beypore",11.17,75.80),("Neendakara",8.94,76.54),("Thoothukudi",8.80,78.18),("Nagapattinam",10.77,79.85),
  ("Chennai Kasimedu",13.12,80.30),("Kakinada",16.95,82.30),("Visakhapatnam",17.70,83.30),("Digha",21.62,87.52),
  ("Andaman waters",11.70,92.70),("Lakshadweep tuna",10.55,72.62)],
"saffron":[("Pampore",34.02,74.93),("Kishtwar",33.31,75.77)],
"apples":[("Kotkhai",31.12,77.53),("Kullu",31.95,77.10),("Kinnaur",31.55,78.25),("Sopore",34.30,74.47),("Shopian",33.72,74.83),("Harsil",31.04,78.74)],
"mangoes":[("Ratnagiri Alphonso",17.00,73.35),("Devgad Alphonso",16.38,73.38),("Malihabad Dasheri",26.92,80.72),("Malda Fazli",25.00,88.10),
  ("Krishnagiri",12.52,78.21),("Gir Kesar",21.30,70.60),("Banganapalle",15.32,78.23)],
"salt":[("Little Rann",23.30,71.20),("Thoothukudi salt pans",8.85,78.12),("Sambhar Lake",26.92,75.10),("Kutch coast",23.05,70.12)],
"silk":[("Ramanagara",12.72,77.28),("Bhagalpur tussar",25.25,86.98),("Kanchipuram",12.83,79.70),("Varanasi",25.32,83.00),("Sualkuchi muga",26.17,91.57)],
}
resources = []
# ids are stable: a later label rename keeps the original id
KEEP_ID = {"sugarcane-pravara-ahilyanagar": "sugarcane-pravara-ahmednagar"}
for kind, pts in R.items():
    for label, la, lo in pts:
        resources.append({"id":KEEP_ID.get(f"{kind}-{slug(label)}", f"{kind}-{slug(label)}"),"kind":kind,"lat":la,"lon":lo,"label":label})

# ---------------- INFRA ----------------
I = [
# major ports (Ministry of Ports, Shipping and Waterways)
("port","Deendayal Port (Kandla)",23.01,70.22,"~140 Mt cargo/yr"),("port","Mumbai Port",18.95,72.85,"~65 Mt/yr"),
("port","Jawaharlal Nehru Port (Nhava Sheva)",18.95,72.95,"~6.4M TEU/yr"),("port","Mormugao Port",15.41,73.80,None),
("port","New Mangalore Port",12.92,74.81,None),("port","Cochin Port",9.97,76.27,None),
("port","V.O. Chidambaranar Port (Tuticorin)",8.75,78.20,None),("port","Chennai Port",13.10,80.30,None),
("port","Kamarajar Port (Ennore)",13.26,80.33,None),("port","Visakhapatnam Port",17.69,83.29,"~80 Mt/yr"),
("port","Paradip Port",20.26,86.67,"~145 Mt/yr"),("port","Syama Prasad Mookerjee Port (Kolkata)",22.55,88.31,None),
("port","Haldia Dock Complex",22.03,88.08,None),
# private / state ports
("port","Mundra Port",22.74,69.70,"India's largest commercial port, ~180 Mt/yr"),("port","Hazira Port",21.09,72.64,None),
("port","Pipavav Port",20.92,71.52,None),("port","Krishnapatnam Port",14.25,80.12,None),("port","Gangavaram Port",17.62,83.23,None),
("port","Dhamra Port",20.80,86.95,None),("port","Kakinada Port",16.97,82.28,None),("port","Vizhinjam International Seaport",8.38,76.99,"Deep-water transhipment hub, opened 2024-25"),
("port","Dahej Port",21.70,72.53,None),("port","Sikka Port (Jamnagar)",22.43,69.83,None),
# airports (AAI traffic)
("airport","Indira Gandhi International Airport (Delhi)",28.556,77.100,"~75M passengers/yr"),
("airport","Chhatrapati Shivaji Maharaj International Airport (Mumbai)",19.090,72.866,"~55M pax/yr"),
("airport","Kempegowda International Airport (Bengaluru)",13.199,77.706,"~40M pax/yr"),
("airport","Rajiv Gandhi International Airport (Hyderabad)",17.240,78.429,"~25M pax/yr"),
("airport","Chennai International Airport",12.994,80.171,"~22M pax/yr"),
("airport","Netaji Subhas Chandra Bose International Airport (Kolkata)",22.654,88.447,"~20M pax/yr"),
("airport","Sardar Vallabhbhai Patel International Airport (Ahmedabad)",23.077,72.635,None),
("airport","Cochin International Airport",10.152,76.402,None),("airport","Pune Airport",18.582,73.920,None),
("airport","Goa International Airport (Dabolim)",15.381,73.831,None),("airport","Manohar International Airport (Mopa, Goa)",15.73,73.87,None),
("airport","Lokpriya Gopinath Bordoloi International Airport (Guwahati)",26.106,91.586,None),
("airport","Chaudhary Charan Singh International Airport (Lucknow)",26.761,80.889,None),
("airport","Jaipur International Airport",26.824,75.812,None),("airport","Thiruvananthapuram International Airport",8.482,76.920,None),
("airport","Calicut International Airport",11.137,75.955,None),("airport","Chandigarh International Airport",30.673,76.788,None),
("airport","Jay Prakash Narayan Airport (Patna)",25.591,85.088,None),("airport","Biju Patnaik International Airport (Bhubaneswar)",20.244,85.818,None),
("airport","Sheikh ul-Alam International Airport (Srinagar)",33.987,74.774,None),("airport","Kushok Bakula Rimpochee Airport (Leh)",34.136,77.546,"~3,256 m elevation"),
("airport","Navi Mumbai International Airport",18.99,73.07,"Opened 2025"),("airport","Noida International Airport (Jewar)",28.17,77.61,"Commercial flights since 15 Jun 2026 (IATA DXN)"),
("airport","Veer Savarkar International Airport (Sri Vijaya Puram)",11.641,92.730,None),
("airport","Dr. Babasaheb Ambedkar International Airport (Nagpur)",21.092,79.047,None),("airport","Devi Ahilyabai Holkar Airport (Indore)",22.722,75.801,None),
("airport","Lal Bahadur Shastri International Airport (Varanasi)",25.452,82.859,None),("airport","Sri Guru Ram Dass Jee International Airport (Amritsar)",31.708,74.797,None),
("airport","Bagdogra Airport",26.681,88.329,None),
# coal power
("power-coal","Vindhyachal Super Thermal Power Station",24.10,82.67,"4,760 MW"),("power-coal","Mundra Thermal Power Station (Adani)",22.82,69.53,"4,620 MW"),
("power-coal","Mundra Ultra Mega Power Plant (Tata)",22.80,69.48,"4,000 MW"),("power-coal","Sasan Ultra Mega Power Project",23.98,82.63,"3,960 MW"),
("power-coal","Talcher Kaniha Super Thermal",21.10,85.08,"3,000 MW"),("power-coal","Korba Super Thermal",22.39,82.68,"2,600 MW"),
("power-coal","Sipat Super Thermal",22.13,82.29,"2,980 MW"),("power-coal","Rihand Super Thermal",24.03,82.79,"3,000 MW"),
("power-coal","Ramagundam Super Thermal",18.76,79.46,"2,600 MW"),("power-coal","Chandrapur Super Thermal",19.98,79.29,"2,920 MW"),
("power-coal","Tiroda Thermal",21.40,79.97,"3,300 MW"),("power-coal","Farakka Super Thermal",24.77,87.90,"2,100 MW"),
("power-coal","Barh Super Thermal",25.48,85.75,"3,300 MW"),("power-coal","Dadri Thermal (NCPS)",28.60,77.61,"1,820 MW"),
# hydro
("power-hydro","Tehri Dam",30.38,78.48,"1,000 MW (+400 MW Koteshwar)"),("power-hydro","Bhakra Nangal",31.41,76.43,"1,379 MW"),
("power-hydro","Sardar Sarovar Dam",21.83,73.75,"1,450 MW"),("power-hydro","Nathpa Jhakri",31.55,77.98,"1,500 MW"),
("power-hydro","Koyna Hydroelectric Project",17.40,73.75,"1,960 MW"),("power-hydro","Srisailam Dam",16.09,78.90,"1,670 MW"),
("power-hydro","Nagarjuna Sagar Dam",16.57,79.31,"816 MW"),("power-hydro","Idukki Dam",9.84,76.98,"780 MW"),
("power-hydro","Subansiri Lower",27.55,94.25,"2,000 MW (commissioning)"),("power-hydro","Indira Sagar",22.28,76.47,"1,000 MW"),
("power-hydro","Salal Hydroelectric",33.14,74.81,"690 MW"),
# nuclear
("power-nuclear","Kudankulam Nuclear Power Plant",8.17,77.71,"2,000 MW (expanding)"),("power-nuclear","Tarapur Atomic Power Station",19.83,72.65,"1,400 MW"),
("power-nuclear","Rajasthan Atomic Power Station (Rawatbhata)",24.87,75.61,"About 1.2 GW in CEA's Mar 2024 state breakdown; current station total unverified (CEA Aug 2026 lists 2,220 MW nuclear in the Northern Region, which also includes Narora)"),("power-nuclear","Kaiga Generating Station",14.86,74.44,"880 MW"),
("power-nuclear","Madras Atomic Power Station (Kalpakkam)",12.56,80.17,"440 MW"),("power-nuclear","Narora Atomic Power Station",28.16,78.41,"440 MW"),
("power-nuclear","Kakrapar Atomic Power Station",21.24,73.35,"~1,840 MW"),
# solar / wind
("power-solar","Bhadla Solar Park",27.54,71.92,"2,245 MW"),("power-solar","Pavagada Solar Park",14.10,77.27,"2,050 MW"),
("power-solar","Kurnool Ultra Mega Solar Park",15.68,78.28,"1,000 MW"),("power-solar","Rewa Ultra Mega Solar",24.48,81.57,"750 MW"),
("power-solar","Khavda Renewable Energy Park",23.85,69.45,"Planned ~30 GW"),("power-solar","Kamuthi Solar Power Project",9.35,78.38,"648 MW"),
("power-solar","NP Kunta Solar Park",14.03,78.43,"~1,500 MW"),("power-solar","Charanka Solar Park",23.92,71.20,"~790 MW"),
("power-wind","Muppandal Wind Farm",8.25,77.55,"~1,500 MW"),("power-wind","Jaisalmer Wind Park",26.85,70.65,"~1,064 MW"),
("power-wind","Brahmanvel Wind Farm (Dhule)",21.05,74.30,"~530 MW"),
# dams
("dam","Hirakud Dam",21.57,83.87,"~25.8 km incl. dykes"),("dam","Tungabhadra Dam",15.27,76.33,None),("dam","Mettur Dam",11.80,77.80,None),
("dam","Krishna Raja Sagara",12.42,76.57,None),("dam","Gandhi Sagar Dam",24.70,75.55,None),("dam","Mullaperiyar Dam",9.53,77.14,None),
("dam","Polavaram Project",17.25,81.65,"Under construction"),("dam","Ukai Dam",21.25,73.59,None),("dam","Farakka Barrage",24.80,87.92,None),
# spaceports
("spaceport","Satish Dhawan Space Centre (Sriharikota)",13.72,80.23,"Two launch pads"),
("spaceport","Kulasekarapattinam Spaceport",8.40,78.05,"SSLV launch complex, under construction"),
("spaceport","Thumba Equatorial Rocket Launching Station",8.53,76.87,"Sounding rockets since 1963"),
# IITs
("iit","IIT Kharagpur",22.31,87.31,None),("iit","IIT Bombay",19.13,72.92,None),("iit","IIT Madras",12.99,80.23,None),
("iit","IIT Kanpur",26.51,80.23,None),("iit","IIT Delhi",28.545,77.193,None),("iit","IIT Guwahati",26.19,91.69,None),
("iit","IIT Roorkee",29.865,77.896,None),("iit","IIT Ropar",30.97,76.47,None),("iit","IIT Bhubaneswar",20.15,85.67,None),
("iit","IIT Gandhinagar",23.21,72.68,None),("iit","IIT Hyderabad",17.59,78.12,None),("iit","IIT Jodhpur",26.47,73.11,None),
("iit","IIT Patna",25.54,84.85,None),("iit","IIT Indore",22.52,75.92,None),("iit","IIT Mandi",31.78,76.99,None),
("iit","IIT (BHU) Varanasi",25.26,82.99,None),("iit","IIT Palakkad",10.81,76.73,None),("iit","IIT Tirupati",13.71,79.59,None),
("iit","IIT (ISM) Dhanbad",23.81,86.44,None),("iit","IIT Bhilai",21.18,81.29,None),("iit","IIT Goa",15.42,74.01,None),
("iit","IIT Jammu",32.80,74.90,None),("iit","IIT Dharwad",15.46,75.00,None),
# IIMs
("iim","IIM Ahmedabad",23.03,72.53,None),("iim","IIM Bangalore",12.89,77.60,None),("iim","IIM Calcutta",22.45,88.30,None),
("iim","IIM Lucknow",26.92,80.94,None),("iim","IIM Kozhikode",11.30,75.88,None),("iim","IIM Indore",22.62,75.81,None),
("iim","IIM Shillong",25.62,91.88,None),("iim","IIM Rohtak",28.88,76.61,None),("iim","IIM Raipur",21.13,81.77,None),
("iim","IIM Tiruchirappalli",10.76,78.81,None),("iim","IIM Udaipur",24.53,73.70,None),("iim","IIM Nagpur",21.03,79.05,None),
("iim","IIM Mumbai",19.13,72.90,None),
# refineries (PPAC)
("refinery","Reliance Jamnagar Refinery",22.35,69.85,"~68 MMTPA (world's largest single site)"),("refinery","Nayara Vadinar Refinery",22.40,69.72,"20 MMTPA"),
("refinery","IOCL Gujarat Refinery (Koyali)",22.38,73.10,"13.7 MMTPA"),("refinery","IOCL Panipat Refinery",29.47,76.92,"15 MMTPA"),
("refinery","IOCL Mathura Refinery",27.45,77.66,"8 MMTPA"),("refinery","IOCL Barauni Refinery",25.40,86.00,"6 MMTPA"),
("refinery","IOCL Paradip Refinery",20.26,86.57,"15 MMTPA"),("refinery","IOCL Haldia Refinery",22.05,88.10,"8 MMTPA"),
("refinery","IOCL Digboi Refinery",27.38,95.63,"0.65 MMTPA (est. 1901)"),("refinery","Numaligarh Refinery",26.60,93.73,"3 MMTPA"),
("refinery","IOCL Guwahati Refinery",26.18,91.79,"1 MMTPA"),("refinery","IOCL Bongaigaon Refinery",26.48,90.60,"2.7 MMTPA"),
("refinery","BPCL & HPCL Mumbai Refineries",19.01,72.89,"~21 MMTPA combined"),("refinery","BPCL Kochi Refinery",9.98,76.39,"15.5 MMTPA"),
("refinery","HPCL Visakh Refinery",17.69,83.25,"15 MMTPA"),("refinery","CPCL Manali Refinery",13.17,80.27,"10.5 MMTPA"),
("refinery","MRPL Mangaluru Refinery",12.99,74.84,"15 MMTPA"),("refinery","HMEL Guru Gobind Singh Refinery (Bathinda)",30.03,74.93,"11.3 MMTPA"),
("refinery","BPCL Bina Refinery",24.13,78.17,"7.8 MMTPA"),("refinery","HPCL Rajasthan Refinery (Pachpadra)",25.92,72.27,"9 MMTPA, under construction"),
]
I += [
('port', 'Vadhavan Port', 19.93, 72.66, "Under construction; approved 2024 as India's 13th major port"),
('iim', 'IIM Ranchi', 23.3, 85.25, None),
('iim', 'IIM Kashipur', 29.24, 78.96, None),
('iim', 'IIM Amritsar', 31.65, 74.93, None),
('iim', 'IIM Bodh Gaya', 24.73, 84.99, None),
('iim', 'IIM Jammu', 32.8, 74.88, None),
('iim', 'IIM Sambalpur', 21.5, 83.88, None),
('iim', 'IIM Sirmaur', 30.44, 77.62, None),
('iim', 'IIM Visakhapatnam', 17.86, 83.38, None),
]
infra = []
seen = set()
for k,n,la,lo,cap in I:
    i = f"{k}-{slug(n)}"
    assert i not in seen, i; seen.add(i)
    d = {"id":i,"kind":k,"name":n,"lat":la,"lon":lo}
    if cap: d["capacity"] = cap
    infra.append(d)

# ---------------- ROUTES ----------------
RT = [
("rail","Delhi-Mumbai Trunk (Rajdhani route)",["delhi","mathura","kota","ratlam","vadodara","surat","vasai-virar","mumbai"]),
("rail","Grand Chord: Delhi-Kolkata",["delhi","aligarh","kanpur","prayagraj","varanasi","gaya","dhanbad","asansol","durgapur","kolkata"]),
("rail","Mumbai-Chennai Line",["mumbai","pune","solapur","kalaburagi","raichur","tirupati","chennai"]),
("rail","East Coast Line: Chennai-Kolkata",["chennai","nellore","vijayawada","rajahmundry","visakhapatnam","berhampur","bhubaneswar","cuttack","kharagpur","kolkata"]),
("rail","Grand Trunk: Delhi-Chennai",["delhi","agra","gwalior","jhansi","bhopal","nagpur","chandrapur","warangal","vijayawada","chennai"]),
("rail","Howrah-Nagpur-Mumbai Line",["mumbai","nashik","jalgaon","akola","amravati","nagpur","bhilai","raipur","bilaspur","rourkela","jamshedpur","kharagpur","kolkata"]),
("rail","Delhi-Guwahati (North East corridor)",["delhi","moradabad","bareilly","lucknow","gorakhpur","muzaffarpur","begusarai","purnia","siliguri","guwahati"]),
("rail","Upper Assam Line",["guwahati","dimapur","jorhat","dibrugarh","digboi"]),
("rail","Delhi-Jammu-Srinagar (incl. USBRL)",["delhi","panipat","ambala","ludhiana","jalandhar","jammu","katra","srinagar"]),
("rail","Delhi-Amritsar Line",["delhi","panipat","ambala","ludhiana","jalandhar","amritsar"]),
("rail","Konkan Railway",["mumbai","ratnagiri","margao","karwar","udupi","mangaluru"]),
("rail","West Coast Line: Mangaluru-Kanyakumari",["mangaluru","kannur","kozhikode","malappuram","thrissur","kochi","alappuzha","kollam","thiruvananthapuram","kanyakumari"]),
("rail","Chennai-Kochi Line (via Palakkad Gap)",["chennai","vellore","salem","erode","tiruppur","coimbatore","palakkad","thrissur"]),
("rail","Chennai-Bengaluru-Mysuru Line",["chennai","vellore","bengaluru","mysuru"]),
("rail","Chennai-Kanyakumari Main Line",["chennai","tiruchirappalli","madurai","tirunelveli","kanyakumari"]),
("rail","Delhi-Ahmedabad (via Jaipur)",["delhi","gurugram","alwar","jaipur","ajmer","mount-abu","ahmedabad"]),
("rail","Pune-Bengaluru Line",["pune","sangli","belagavi","hubballi","davanagere","bengaluru"]),
("rail","Hyderabad-Bengaluru Line",["hyderabad","kurnool","anantapur","bengaluru"]),
("rail","Delhi-Dehradun Line",["delhi","meerut","roorkee","haridwar","dehradun"]),
("rail","Kolkata-Siliguri Line",["kolkata","malda","siliguri"]),
("rail","Darjeeling Himalayan Railway",["siliguri","darjeeling"]),
("rail","Mumbai-Ahmedabad Line",["mumbai","vasai-virar","surat","vadodara","ahmedabad"]),
("rail","Hyderabad-Mumbai Line",["hyderabad","kalaburagi","solapur","pune"]),
("expressway","Mumbai-Pune Expressway",["mumbai","pune"]),
("expressway","Yamuna Expressway",["noida","agra"]),
("expressway","Agra-Lucknow Expressway",["agra","lucknow"]),
("expressway","Purvanchal Expressway",["lucknow","ghazipur"]),
("expressway","Samruddhi Mahamarg (Mumbai-Nagpur)",["nagpur","aurangabad","shirdi","mumbai"]),
("expressway","Delhi-Mumbai Expressway",["delhi","gurugram","kota","ratlam","vadodara","surat","mumbai"]),
("expressway","Ahmedabad-Vadodara Expressway",["ahmedabad","vadodara"]),
("expressway","Bengaluru-Mysuru Expressway",["bengaluru","mysuru"]),
("expressway","Delhi-Meerut Expressway",["delhi","ghaziabad","meerut"]),
]
AIR = [("delhi","mumbai"),("delhi","bengaluru"),("mumbai","bengaluru"),("delhi","hyderabad"),("delhi","kolkata"),
 ("mumbai","hyderabad"),("delhi","chennai"),("mumbai","chennai"),("bengaluru","kolkata"),("delhi","pune"),("delhi","ahmedabad"),
 ("delhi","panaji"),("mumbai","panaji"),("delhi","srinagar"),("delhi","lucknow"),("delhi","patna"),("delhi","guwahati"),
 ("kolkata","guwahati"),("bengaluru","kochi"),("chennai","kolkata"),("delhi","leh"),("kolkata","port-blair"),("chennai","port-blair"),
 ("mumbai","kolkata"),("bengaluru","pune"),("delhi","kochi"),("hyderabad","chennai"),("bengaluru","hyderabad")]
routes = []
for k,n,cs in RT:
    routes.append({"id":f"{k}-{slug(n)}","kind":k,"name":n,"cities":cs})
for a,b in AIR:
    routes.append({"id":f"air-{a}-{b}","kind":"air","cities":[a,b]})

# routes.json is built by pipeline/build_rail.py and pipeline/build_routes.py; the RT/AIR lists above are the
# original placeholder routes and are no longer written.
for name,obj in [("wonders",wonders),("resources",resources),("infra",infra)]:
    json.dump(obj, open(D+name+".json","w"), ensure_ascii=False, indent=1)
    print(name, len(obj))
