# id | name | lat | lon | era | period | kind | blurb
SITES_RAW = r"""
dholavira|Dholavira|23.887|70.213|indus|c. 3000-1500 BCE|indus|A Harappan city on Khadir island in the Rann of Kutch, with stepped reservoirs and a ten-letter signboard; a UNESCO World Heritage Site.
lothal|Lothal|22.522|72.249|indus|c. 2400-1900 BCE|indus|Harappan bead-making town near the Gulf of Khambhat whose brick basin is often read as the world's oldest known dock.
rakhigarhi|Rakhigarhi|29.290|76.114|indus|c. 4600-1800 BCE|indus|One of the largest Harappan settlements anywhere, in Haryana's Hisar district; ancient DNA from its burials has reshaped origin debates.
kalibangan|Kalibangan|29.473|74.130|indus|c. 3500-1750 BCE|indus|Ghaggar-bank site in Rajasthan with a ploughed pre-Harappan field and rows of fire altars.
banawali|Banawali|29.597|75.391|indus|c. 2500-1700 BCE|indus|Fortified Harappan town in Fatehabad whose radial streets break the usual grid pattern.
surkotada|Surkotada|23.618|70.842|indus|c. 2100-1700 BCE|indus|Small fortified Harappan outpost in Kutch, debated for its possible horse bones.
bhirrana|Bhirrana|29.555|75.565|indus|c. 7000-1800 BCE|indus|Haryana mound claimed to preserve one of the earliest continuous sequences leading into Harappan urbanism.
sinauli|Sinauli|29.140|77.250|indus|c. 2000-1800 BCE|indus|Late Harappan-era burial ground near Baghpat where copper-sheathed carts, swords and coffins were unearthed.
harappa|Harappa (Pakistan)|30.631|72.864|indus|c. 3300-1300 BCE|indus|The type-site on the Ravi that gave the civilisation its name; now in Pakistani Punjab.
mohenjo-daro|Mohenjo-daro (Pakistan)|27.329|68.139|indus|c. 2500-1900 BCE|indus|The great Indus metropolis in Sindh with its Great Bath, granary and dancing-girl bronze.
hastinapur|Hastinapur|29.161|78.009|vedic|c. 1200-600 BCE|vedic|Upper Ganga site tied to the Kuru capital of the Mahabharata, yielding Painted Grey Ware.
kurukshetra|Kurukshetra|29.969|76.878|vedic|c. 1000 BCE onward|vedic|The Kuru heartland and traditional field of the Mahabharata war and the Bhagavad Gita.
ayodhya|Ayodhya|26.795|82.194|vedic|c. 700 BCE onward|vedic|Sarayu-bank city remembered as Rama's capital of Kosala and a major pilgrimage centre.
kashi|Kashi (Varanasi)|25.317|83.010|vedic|c. 1000 BCE onward|vedic|One of the world's oldest continuously inhabited cities, sacred to Shiva, on the ghats of the Ganga.
indraprastha|Indraprastha (Purana Qila)|28.609|77.243|vedic|c. 1000 BCE onward|vedic|Delhi mound linked with the Pandava capital, with layers running from Painted Grey Ware to Mughal times.
mathura|Mathura|27.492|77.673|mahajanapada|c. 600 BCE onward|vedic|Capital of the Shurasena realm, Krishna's birthplace and later a Kushan centre of sculpture.
rajgir|Rajagriha (Rajgir)|25.026|85.421|mahajanapada|c. 600-400 BCE|capital|Hill-ringed first capital of Magadha with cyclopean walls; site of the First Buddhist Council.
vaishali|Vaishali|25.990|85.130|mahajanapada|c. 600 BCE onward|capital|Seat of the Licchavi-led Vajji republic, birthplace of Mahavira and host of the Second Buddhist Council.
kaushambi|Kaushambi|25.339|81.391|mahajanapada|c. 600 BCE-600 CE|capital|Fortified Yamuna-bank capital of the Vatsa kingdom, visited by the Buddha.
shravasti|Shravasti|27.517|82.050|mahajanapada|c. 600 BCE onward|buddhist|Kosala capital where the Buddha spent many rainy seasons at the Jetavana grove.
bodh-gaya|Bodh Gaya|24.696|84.991|mahajanapada|c. 528 BCE onward|buddhist|The place of the Buddha's enlightenment under the Bodhi tree; the Mahabodhi temple is a World Heritage Site.
sarnath|Sarnath|25.381|83.024|mahajanapada|c. 528 BCE onward|buddhist|Deer park near Varanasi where the Buddha gave his first sermon; Ashoka's lion capital became India's national emblem.
kushinagar|Kushinagar|26.741|83.888|mahajanapada|c. 483 BCE onward|buddhist|Where the Buddha attained parinirvana; the reclining-Buddha shrine draws pilgrims from across Asia.
lumbini|Lumbini (Nepal)|27.469|83.276|mahajanapada|c. 563 BCE onward|buddhist|The Buddha's birthplace in the Nepal Terai, marked by an Ashokan pillar.
nalanda|Nalanda Mahavihara|25.136|85.443|classical|5th-12th century CE|buddhist|A residential monastic university with thousands of students and a famed library, ruined c. 1200; a World Heritage Site.
vikramashila|Vikramashila|25.324|87.285|early-medieval|c. 800-1200 CE|buddhist|Pala-founded monastic university near Bhagalpur and a hub of Vajrayana learning that trained Atisha.
sanchi|Sanchi|23.480|77.740|maurya|3rd century BCE-12th century CE|buddhist|Hilltop stupa complex begun by Ashoka, with carved toranas telling Jataka stories; a World Heritage Site.
amaravati|Amaravati Stupa|16.575|80.358|classical|c. 200 BCE-300 CE|buddhist|Krishna-valley great stupa whose limestone reliefs defined an Andhra school of Buddhist art.
nagarjunakonda|Nagarjunakonda|16.520|79.243|classical|3rd-4th century CE|buddhist|Ikshvaku-era Buddhist city whose monuments were moved to an island before the Nagarjuna Sagar dam flooded the valley.
ratnagiri-od|Ratnagiri (Odisha)|20.640|86.330|early-medieval|5th-13th century CE|buddhist|Odisha monastery with a brick stupa and finely carved Buddha heads, part of the Diamond Triangle.
pataliputra|Pataliputra|25.594|85.137|maurya|c. 490 BCE-6th century CE|capital|Magadha, Mauryan and Gupta capital beside modern Patna, whose timber palisades Megasthenes described.
ujjain|Ujjain (Ujjayini)|23.179|75.785|mahajanapada|c. 600 BCE onward|capital|Capital of Avanti, a prime meridian for Indian astronomers and one of the Kumbh Mela cities.
taxila|Taxila (Pakistan)|33.746|72.787|mahajanapada|c. 600 BCE-500 CE|capital|Gandhara city of learning on the Silk Road, associated with Chanakya and Panini; now in Pakistan.
kanchipuram|Kanchipuram|12.834|79.704|early-medieval|c. 300-900 CE|capital|Pallava capital and 'city of a thousand temples', also a renowned silk-weaving town.
thanjavur|Thanjavur|10.783|79.132|early-medieval|c. 850-1279 CE|capital|Chola capital crowned by Rajaraja I's Brihadisvara temple, completed in 1010.
madurai|Madurai|9.925|78.120|classical|c. 300 BCE onward|capital|Pandya capital associated with the Sangam academies and the Meenakshi Amman temple.
badami|Badami (Vatapi)|15.919|75.677|early-medieval|c. 543-753 CE|capital|Chalukya capital with rock-cut cave temples above a red sandstone lake.
pattadakal|Pattadakal|15.948|75.816|early-medieval|7th-8th century CE|temple|Chalukyan coronation site where Nagara and Dravida temple styles stand side by side; a World Heritage Site.
aihole|Aihole|16.018|75.882|early-medieval|5th-8th century CE|temple|An early laboratory of Hindu temple design, with over a hundred shrines including the apsidal Durga temple.
manyakheta|Manyakheta (Malkhed)|17.193|77.162|early-medieval|c. 818-982 CE|capital|Rashtrakuta capital founded by Amoghavarsha I on the Kagina river.
kannauj|Kannauj|27.055|79.918|early-medieval|c. 600-1036 CE|capital|Harsha's capital and the prize in the three-way Pala-Pratihara-Rashtrakuta contest.
gangaikonda|Gangaikonda Cholapuram|11.206|79.449|early-medieval|c. 1025-1279 CE|capital|New capital built by Rajendra I to celebrate his northern march to the Ganga.
mamallapuram|Mamallapuram|12.617|80.199|early-medieval|7th-8th century CE|temple|Pallava port with the Shore Temple, monolithic rathas and the vast 'Arjuna's Penance' relief.
hampi|Hampi (Vijayanagara)|15.335|76.460|mughal|c. 1336-1565 CE|capital|Boulder-strewn ruins of the Vijayanagara capital, with the Virupaksha and Vittala temples; a World Heritage Site.
warangal|Warangal Fort|17.957|79.613|sultanate|c. 1199-1323 CE|capital|Kakatiya capital whose carved stone gateways now serve as Telangana's emblem.
halebidu|Halebidu (Dorasamudra)|13.213|75.994|early-medieval|12th-14th century CE|capital|Hoysala capital whose Hoysaleswara temple is a riot of soapstone friezes.
khajuraho|Khajuraho|24.852|79.934|early-medieval|c. 950-1050 CE|temple|Chandela temple group renowned for exuberant sculpture; a World Heritage Site.
konark|Konark Sun Temple|19.887|86.095|sultanate|c. 1250 CE|temple|Narasimhadeva I's temple shaped as the Sun god's stone chariot with 24 carved wheels.
qutb|Qutb Minar complex|28.524|77.185|sultanate|1193-1368 CE|capital|Fluted victory tower begun by Qutb ud-Din Aibak beside an iron pillar of Gupta date.
gaur|Gaur|24.866|88.127|sultanate|c. 1200-1575 CE|capital|Long-time capital of Bengal under Sena kings and Bengal sultans, now ruins of brick mosques and gates.
bidar|Bidar|17.923|77.528|sultanate|1430-1619 CE|fort|Bahmani capital with a massive fort and Mahmud Gawan's tiled madrasa.
mandu|Mandu|22.336|75.399|sultanate|c. 1400-1561 CE|fort|Malwa sultans' plateau capital, home of the Jahaz Mahal and the tale of Baz Bahadur and Rupmati.
chittorgarh|Chittorgarh|24.886|74.646|sultanate|7th-16th century CE|fort|Mewar's huge hill fort, scene of three famous sieges and site of the Vijay Stambha tower.
fatehpur-sikri|Fatehpur Sikri|27.094|77.661|mughal|1571-1585 CE|capital|Akbar's red sandstone capital with the Buland Darwaza, abandoned within two decades.
agra-fort|Agra Fort|27.180|78.021|mughal|1565-1638 CE|fort|Mughal citadel on the Yamuna from which Shah Jahan, in captivity, gazed at the Taj Mahal.
golconda|Golconda|17.383|78.401|mughal|1518-1687 CE|fort|Qutb Shahi fortress famed for acoustics and as the trading hub for Kollur diamonds such as the Koh-i-Noor.
bijapur|Bijapur (Vijayapura)|16.830|75.736|mughal|1490-1686 CE|capital|Adil Shahi capital whose Gol Gumbaz has one of the largest domes of its era.
sivasagar|Sivasagar (Rangpur)|26.977|94.627|maratha|18th century CE|capital|Ahom capital with the Rang Ghar pavilion and Talatal Ghar palace.
raigad|Raigad Fort|18.234|73.440|maratha|1674-1689 CE|fort|Hill fort where Shivaji was crowned Chhatrapati in 1674 and where he died.
shaniwar-wada|Shaniwar Wada, Pune|18.519|73.855|maratha|1732-1818 CE|capital|Seat of the Peshwas, from which Maratha power was directed across India.
murshidabad|Murshidabad|24.186|88.269|maratha|1704-1772 CE|capital|Capital of the Nawabs of Bengal, the richest Mughal province, until after Plassey.
golden-temple|Harmandir Sahib, Amritsar|31.620|74.876|mughal|1589 CE onward|temple|The holiest gurdwara of Sikhism, gilded under Maharaja Ranjit Singh.
kalinga|Kalinga war (Dhauli)|20.192|85.838|maurya|261 BCE|battle|Battlefield whose carnage turned Ashoka toward dhamma; a rock edict at Dhauli records his remorse.
tarain|Battles of Tarain|29.800|76.920|sultanate|1191 and 1192 CE|battle|Prithviraj Chauhan repelled Muhammad of Ghor here in 1191 but lost the rematch a year later.
panipat-1|First Battle of Panipat|29.390|76.970|mughal|1526 CE|battle|Babur's guns and tulughma tactics routed Ibrahim Lodi, founding the Mughal Empire.
panipat-2|Second Battle of Panipat|29.420|76.930|mughal|1556 CE|battle|Akbar's regent Bairam Khan defeated Hemu, securing the Mughal restoration.
panipat-3|Third Battle of Panipat|29.450|77.010|maratha|1761 CE|battle|Ahmad Shah Abdali crushed the Maratha army in one of the bloodiest single-day battles of the century.
khanwa|Battle of Khanwa|27.030|77.530|mughal|1527 CE|battle|Babur defeated Rana Sanga's Rajput confederacy, entrenching Mughal rule in the north.
haldighati|Haldighati|24.892|73.698|mughal|1576 CE|battle|Narrow yellow-earth pass where Maharana Pratap fought Akbar's army under Man Singh.
talikota|Battle of Talikota|16.475|76.310|mughal|1565 CE|battle|The allied Deccan sultanates defeated Vijayanagara, leading to the sack of Hampi.
saraighat|Battle of Saraighat|26.180|91.690|mughal|1671 CE|battle|Ahom general Lachit Borphukan defeated a Mughal fleet on the Brahmaputra near Guwahati.
plassey|Battle of Plassey|23.800|88.250|colonial|1757 CE|battle|Robert Clive's victory over Siraj-ud-Daulah, aided by defection, opened Bengal to Company rule.
wandiwash|Battle of Wandiwash|12.500|79.600|colonial|1760 CE|battle|British victory that ended French ambitions for an Indian empire.
buxar|Battle of Buxar|25.564|83.979|colonial|1764 CE|battle|Company troops beat the combined forces of Mir Qasim, Awadh and the Mughal emperor, winning the diwani of Bengal.
seringapatam|Siege of Seringapatam|12.422|76.682|maratha|1799 CE|battle|Tipu Sultan died defending his island capital in the final Anglo-Mysore war.
assaye|Battle of Assaye|20.250|75.890|maratha|1803 CE|battle|Arthur Wellesley's costly win over the Scindia-Bhonsle armies in the Second Anglo-Maratha War.
kohima|Battle of Kohima|25.666|94.105|freedom|1944 CE|battle|The 'Stalingrad of the East', fought across a tennis court, halted Japan's advance into India.
imphal|Battle of Imphal|24.817|93.937|freedom|1944 CE|battle|Months-long siege in which British-Indian forces broke the Japanese and INA offensive.
longewala|Battle of Longewala|27.530|70.160|republic|1971 CE|battle|A small Indian post in the Thar held off a Pakistani armoured thrust until air support arrived.
kargil|Kargil War (Dras)|34.430|75.760|republic|1999 CE|battle|High-altitude conflict in which India recaptured heights such as Tiger Hill and Tololing.
muziris|Muziris (Pattanam)|10.155|76.207|classical|c. 100 BCE-400 CE|port|Fabled Malabar pepper port frequented by Roman ships, probably near today's Pattanam.
arikamedu|Arikamedu|11.904|79.818|classical|c. 200 BCE-200 CE|port|Indo-Roman bead and textile emporium near Puducherry where Roman amphorae have been found.
poompuhar|Poompuhar (Kaveripattinam)|11.143|79.855|classical|c. 300 BCE-300 CE|port|Early Chola harbour at the Kaveri mouth, celebrated in the Tamil epic Silappatikaram.
korkai|Korkai|8.630|78.070|classical|c. 800 BCE-300 CE|port|Pandya pearl-fishing port on the Gulf of Mannar mentioned by Greek geographers.
tamralipti|Tamralipti (Tamluk)|22.300|87.920|maurya|c. 300 BCE-800 CE|port|Bengal's ancient gateway to Sri Lanka and Southeast Asia, used by the pilgrim Faxian.
bharuch|Bharuch (Barygaza)|21.705|72.998|classical|c. 100 BCE onward|port|Narmada-mouth port that the Periplus calls the chief mart of western India.
sopara|Sopara (Shurparaka)|19.420|72.790|maurya|c. 300 BCE-300 CE|port|Konkan port north of Mumbai with an Ashokan edict and an early Buddhist stupa.
calicut|Calicut (Kozhikode)|11.258|75.780|sultanate|c. 1300-1600 CE|port|Spice port of the Zamorins where Vasco da Gama landed nearby in 1498.
ajanta|Ajanta Caves|20.552|75.700|classical|2nd century BCE-5th century CE|cave|Thirty rock-cut Buddhist caves with the finest surviving ancient Indian murals; a World Heritage Site.
ellora|Ellora Caves|20.026|75.179|early-medieval|c. 600-1000 CE|cave|Buddhist, Hindu and Jain caves side by side, crowned by the monolithic Kailasa temple.
elephanta|Elephanta Caves|18.963|72.931|early-medieval|c. 6th century CE|cave|Island cave temple in Mumbai harbour with the three-headed Sadashiva sculpture.
bhimbetka|Bhimbetka Rock Shelters|22.938|77.613|prehistoric|c. 10000 BCE onward|cave|Sandstone shelters with Mesolithic paintings of hunts and dances, among India's oldest art.
udayagiri-mp|Udayagiri Caves (Vidisha)|23.537|77.772|classical|c. 400 CE|cave|Gupta-era rock-cut shrines featuring the colossal Varaha panel.
udayagiri-od|Udayagiri & Khandagiri|20.263|85.785|classical|c. 1st century BCE|cave|Jain monastic caves near Bhubaneswar bearing King Kharavela's Hathigumpha inscription.
barabar|Barabar Caves|25.005|85.063|maurya|3rd century BCE|cave|India's oldest surviving rock-cut caves, mirror-polished and gifted by Ashoka to the Ajivikas.
karla|Karla Caves|18.783|73.471|classical|c. 1st century BCE|cave|A vast Buddhist chaitya hall with a timber-ribbed vault on the Bhor Ghat trade route.
fort-kochi|Fort Kochi|9.965|76.242|mughal|1503 CE onward|colonial|Site of the first European fort in India, later Dutch and British; Vasco da Gama was first buried here.
old-goa|Old Goa (Velha Goa)|15.503|73.912|mughal|1510-1843 CE|colonial|Capital of Portuguese India with the Basilica of Bom Jesus holding St Francis Xavier's relics.
diu-fort|Diu Fort|20.714|70.996|mughal|1535 CE onward|colonial|Sea-girt Portuguese fortress guarding an island that stayed Portuguese until 1961.
surat|Surat English Factory|21.196|72.819|mughal|1612 CE onward|colonial|First English East India Company trading post, licensed by Jahangir.
fort-st-george|Fort St George, Chennai|13.080|80.287|mughal|1644 CE onward|colonial|First major English fortress in India, nucleus of Madras and today the Tamil Nadu secretariat.
tranquebar|Tranquebar (Fort Dansborg)|11.029|79.856|mughal|1620-1845 CE|colonial|Danish trading colony on the Coromandel coast where the first Tamil Bible was printed.
pondicherry|Pondicherry|11.934|79.830|maratha|1674-1954 CE|colonial|Capital of French India, its boulevards and seaside promenade still laid out on a grid.
chinsurah|Chinsurah|22.900|88.390|maratha|1656-1825 CE|colonial|Dutch East India Company settlement on the Hooghly.
fort-william|Fort William, Kolkata|22.556|88.338|colonial|1696 / 1781 CE|colonial|Company fortress rebuilt after Plassey on the Hooghly; Calcutta became British India's capital.
shimla|Viceregal Lodge, Shimla|31.104|77.143|colonial|1888 CE|colonial|Summer seat of the Raj and venue of the 1945 Simla Conference.
gateway|Gateway of India|18.922|72.835|colonial|1924 CE|colonial|Basalt arch on Mumbai's waterfront through which the last British troops departed in 1948.
new-delhi|Rashtrapati Bhavan, New Delhi|28.614|77.199|colonial|1931 CE|colonial|Lutyens's Viceroy's House, centrepiece of the new imperial capital and now the President's residence.
barrackpore|Barrackpore|22.760|88.370|freedom|1857 CE|freedom|Cantonment where sepoy Mangal Pandey attacked his officers in March 1857.
meerut|Meerut 1857|28.980|77.700|freedom|10 May 1857|freedom|Sepoys rose here and marched on Delhi, sparking the great uprising of 1857.
lucknow-residency|Lucknow Residency|26.861|80.928|freedom|1857 CE|freedom|Ruined British compound besieged for months during the 1857 uprising.
jhansi|Jhansi Fort|25.458|78.576|freedom|1857-58 CE|freedom|Fortress of Rani Lakshmibai, who led its defence and fell in battle at Gwalior.
champaran|Champaran|26.650|84.920|freedom|1917 CE|freedom|Indigo farmers' grievances drew Gandhi into his first Indian satyagraha.
kheda|Kheda|22.750|72.680|freedom|1918 CE|freedom|Peasant no-tax campaign that brought Vallabhbhai Patel into Gandhi's movement.
jallianwala|Jallianwala Bagh|31.621|74.880|freedom|13 April 1919|freedom|Walled garden where General Dyer's troops fired on an unarmed crowd, a turning point for nationalism.
chauri-chaura|Chauri Chaura|26.645|83.580|freedom|1922 CE|freedom|Clash in which a police station was burnt, prompting Gandhi to halt Non-Cooperation.
vaikom|Vaikom|9.750|76.390|freedom|1924-25 CE|freedom|Satyagraha for the right of all castes to use roads around the Vaikom temple.
kakori|Kakori|26.870|80.790|freedom|1925 CE|freedom|HRA revolutionaries including Ram Prasad Bismil and Ashfaqulla Khan seized a train carrying treasury cash.
bardoli|Bardoli|21.120|73.110|freedom|1928 CE|freedom|Successful farmers' satyagraha that earned Vallabhbhai Patel the title 'Sardar'.
sabarmati|Sabarmati Ashram|23.061|72.581|freedom|1917-1930 CE|freedom|Gandhi's riverside base in Ahmedabad and starting point of the Salt March.
dandi|Dandi|20.888|72.800|freedom|6 April 1930|freedom|Coastal village where Gandhi broke the salt law after a 24-day march.
cellular-jail|Cellular Jail|11.674|92.748|freedom|1906-1938 CE|freedom|Star-shaped 'Kala Pani' prison in Sri Vijaya Puram (Port Blair) where many freedom fighters were held.
sevagram|Sevagram|20.735|78.665|freedom|1936-1948 CE|freedom|Gandhi's later ashram near Wardha, nerve centre of the movement in the 1940s.
august-kranti|August Kranti Maidan|18.962|72.811|freedom|8 August 1942|freedom|Bombay ground where Congress launched the Quit India call of 'Do or Die'.
moirang|Moirang|24.497|93.770|freedom|14 April 1944|freedom|Manipur town where the INA raised the Indian tricolour on Indian soil.
red-fort|Red Fort|28.656|77.241|freedom|1639 CE; 15 August 1947|freedom|Shah Jahan's palace-fort, scene of the INA trials and of the Prime Minister's Independence Day address.
"""

EVENTS_RAW = r"""
-7000|Farming at Mehrgarh|29.39|67.61|Wheat, barley and cattle herding take hold on the Kachi plain, foreshadowing the Indus cities.
-2600|Mature Harappan cities|27.33|68.14|Mohenjo-daro, Harappa, Dholavira and Rakhigarhi reach their urban peak.
-1900|Indus cities decline||| Shifting rivers and weakened trade empty the great Harappan cities over a few centuries.
-1500|Rigveda composed|30.5|75.5|The oldest Vedic hymns take shape in the land of seven rivers.
-1000|Iron and the Gangetic plain|28.0|79.0|Iron tools and Painted Grey Ware accompany settlement of the upper Ganga valley.
-600|Sixteen Mahajanapadas|25.5|83.0|Kingdoms and republics such as Magadha, Kosala, Vajji and Avanti dominate the north.
-528|The Buddha's enlightenment|24.696|84.991|Siddhartha Gautama attains awakening at Bodh Gaya (traditional dating).
-326|Alexander reaches the Indus|32.9|73.6|The Macedonian army crosses into Punjab and fights Porus before turning back at the Beas.
-322|Chandragupta founds the Maurya Empire|25.594|85.137|With Chanakya's help, Chandragupta topples the Nandas at Pataliputra.
-261|Kalinga war and Ashoka's turn|20.19|85.84|Shocked by the slaughter, Ashoka embraces Buddhism and carves edicts of dhamma.
-185|Fall of the Mauryas|25.594|85.137|General Pushyamitra kills the last Mauryan king and founds the Shunga dynasty.
78|Shaka era begins|||The reckoning later adopted as India's national calendar starts in 78 CE.
127|Kanishka's reign|34.01|71.58|The Kushan emperor patronises Buddhism and the Gandhara and Mathura art schools.
320|Gupta Empire founded|25.594|85.137|Chandragupta I is crowned, opening a classical golden age.
405|Faxian's pilgrimage|25.594|85.137|The Chinese monk records a prosperous, peaceful Gupta realm.
427|Nalanda flourishes|25.136|85.443|The great monastic university grows under Gupta patronage (traditional founding).
499|Aryabhatiya written|25.594|85.137|Aryabhata sets out place-value arithmetic, pi to four decimals and a spinning Earth.
550|Gupta decline|||Hunnic raids and fractured authority end the Gupta imperium.
606|Harsha takes the throne|27.055|79.918|Harshavardhana rules the north from Kannauj and later hosts Xuanzang.
618|Pulakeshin II halts Harsha|22.0|76.0|The Chalukya king stops Harsha's southward march at the Narmada.
712|Arabs conquer Sindh|25.4|68.4|Muhammad bin Qasim brings Sindh into the Umayyad Caliphate.
788|Adi Shankaracharya's era|10.15|76.42|The Advaita philosopher from Kalady travels India founding mathas (traditional date).
1010|Brihadisvara temple completed|10.783|79.132|Rajaraja Chola I dedicates the towering Thanjavur temple.
1025|Chola naval raid on Srivijaya|5.6|98.0|Rajendra I's fleet strikes ports across the Strait of Malacca.
1192|Second Battle of Tarain|29.8|76.92|Muhammad of Ghor defeats Prithviraj Chauhan, opening north India to Turkic rule.
1206|Delhi Sultanate founded|28.524|77.185|Qutb ud-Din Aibak becomes the first Sultan of Delhi.
1236|Razia Sultan crowned|28.6|77.2|The only woman to rule the Delhi Sultanate takes the throne.
1336|Vijayanagara founded|15.335|76.46|Harihara and Bukka establish a new capital on the Tungabhadra.
1398|Timur sacks Delhi|28.6|77.2|The Central Asian conqueror devastates the city.
1469|Birth of Guru Nanak|31.47|73.71|The founder of Sikhism is born at Talwandi, now Nankana Sahib.
1498|Vasco da Gama reaches Calicut|11.38|75.72|The Portuguese open a direct sea route from Europe to India.
1526|First Battle of Panipat|29.39|76.97|Babur defeats Ibrahim Lodi and founds the Mughal Empire.
1556|Akbar's accession|29.42|76.93|The 13-year-old emperor wins at Panipat and goes on to build an empire of tolerance.
1565|Battle of Talikota|16.475|76.31|Deccan sultanates defeat Vijayanagara and sack Hampi.
1600|East India Company chartered|||Elizabeth I grants the London merchants' company its monopoly on eastern trade.
1653|Taj Mahal complex completed|27.175|78.042|Shah Jahan's tomb complex for Mumtaz Mahal is completed in Agra; UNESCO dates the white-marble mausoleum itself to 1631-1648.
1674|Shivaji crowned Chhatrapati|18.234|73.44|Coronation at Raigad formalises the Maratha kingdom.
1707|Death of Aurangzeb|19.09|74.74|The last strong Mughal emperor dies near Ahmednagar (now Ahilyanagar) in the Deccan; provinces drift toward autonomy.
1739|Nadir Shah sacks Delhi|28.65|77.23|The Persian ruler carries off the Peacock Throne and the Koh-i-Noor.
1757|Battle of Plassey|23.8|88.25|Clive's victory begins British political control of Bengal.
1761|Third Battle of Panipat|29.45|77.01|Ahmad Shah Abdali defeats the Marathas.
1799|Fall of Tipu Sultan|12.422|76.682|Seringapatam falls and Mysore is restored to the Wodeyars under British control.
1799|Ranjit Singh takes Lahore|31.588|74.31|The Sikh Empire is born.
1818|Maratha power ends|18.52|73.86|The Third Anglo-Maratha War leaves the Company paramount in India.
1853|First passenger train|18.94|72.84|A train runs from Bori Bunder to Thane, starting Indian Railways.
1857|Uprising of 1857|28.98|77.7|Sepoys at Meerut revolt and proclaim Bahadur Shah Zafar emperor in Delhi.
1858|Crown rule begins|22.57|88.36|The Government of India Act transfers power from the Company to the British Crown.
1885|Indian National Congress founded|18.94|72.83|Seventy-two delegates meet in Bombay for the first session.
1905|Partition of Bengal|22.57|88.36|Curzon's division of Bengal ignites the Swadeshi movement; it is reversed in 1911.
1911|Capital moves to Delhi|28.61|77.2|George V announces the shift of the capital from Calcutta at the Delhi Durbar.
1913|Tagore wins the Nobel Prize|22.68|87.68|Rabindranath Tagore becomes the first non-European literature laureate for Gitanjali.
1919|Jallianwala Bagh massacre|31.621|74.88|Troops fire on a peaceful gathering in Amritsar.
1920|Non-Cooperation Movement|||Gandhi calls for boycott of British institutions and goods.
1930|Salt March|20.888|72.8|Gandhi walks 385 km to Dandi to make salt in defiance of British law.
1942|Quit India Movement|18.962|72.811|Congress demands immediate British withdrawal; leaders are jailed overnight.
1943|Azad Hind government|11.67|92.74|Subhas Chandra Bose proclaims the Provisional Government of Free India in Singapore and in December raises the tricolour at Port Blair (now Sri Vijaya Puram).
1947|Independence and Partition|28.656|77.241|India becomes free at midnight on 15 August, amid partition and mass migration.
1948|Assassination of Gandhi|28.6|77.22|Mahatma Gandhi is shot in New Delhi on 30 January.
1950|Constitution comes into force|28.614|77.199|India becomes a sovereign democratic republic on 26 January.
1951|First general election|||About 173 million eligible voters, most voting for the first time, make the 1951-52 polls the largest election held until then.
1956|States reorganised on linguistic lines|||The States Reorganisation Act redraws India's internal map.
1961|Liberation of Goa|15.5|73.83|Indian forces end 451 years of Portuguese rule.
1962|Sino-Indian War|27.5|92.0|A short border war is fought in Ladakh and NEFA.
1966|Green Revolution|30.9|75.85|High-yield wheat and rice transform Punjab and make India food self-sufficient.
1969|ISRO founded|12.97|77.59|The Indian Space Research Organisation is set up.
1971|Bangladesh Liberation War|23.7|90.4|India's intervention helps Bangladesh win independence.
1974|Smiling Buddha test|27.095|71.75|India's first nuclear test at Pokhran.
1975|Emergency declared|28.61|77.2|Civil liberties are suspended for 21 months.
1983|India wins the Cricket World Cup|||Kapil Dev's team beats the West Indies at Lord's.
1984|Bhopal gas tragedy|23.28|77.41|A methyl isocyanate leak kills thousands in one of the worst industrial disasters.
1991|Economic liberalisation|28.61|77.2|Reforms by Narasimha Rao and Manmohan Singh open the economy.
1998|Pokhran-II|27.095|71.75|A series of nuclear tests makes India a declared nuclear-weapons state.
2008|Chandrayaan-1|13.72|80.23|India's first Moon probe helps detect water on the lunar surface.
2014|Mangalyaan reaches Mars|13.72|80.23|India becomes the first Asian nation to reach Mars orbit, on its first attempt.
2017|GST introduced|||A single goods and services tax unifies India's internal market.
2023|Chandrayaan-3 lands near lunar south pole|13.72|80.23|India becomes the first country to soft-land near the Moon's south pole, on 23 August.
2023|India becomes the most populous country|||UN estimates show India overtaking China in population.
2024|World's largest election|||Some 640 million votes are cast in the 18th Lok Sabha general election.
"""

def build_sites():
    out = []
    for line in SITES_RAW.strip().splitlines():
        i,n,la,lo,era,per,kind,bl = line.split("|")
        out.append({"id":i,"name":n,"lat":float(la),"lon":float(lo),"era":era,"period":per,"kind":kind,"blurb":bl})
    return out

def build_events():
    out = []
    for line in EVENTS_RAW.strip().splitlines():
        y,t,la,lo,bl = line.split("|")
        e = {"year":int(y),"title":t}
        if la.strip(): e["lat"]=float(la); e["lon"]=float(lo)
        e["blurb"]=bl.strip()
        out.append(e)
    return out
