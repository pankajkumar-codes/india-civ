import json, re
# id|name|kind|lat|lon|area|flagship (;)|blurb
PARKS = r"""
bandipur-tr|Bandipur Tiger Reserve|tiger-reserve|11.66|76.63|1456|Bengal tiger;Asian elephant;Gaur|One of the first nine Project Tiger reserves (1973), a dry-deciduous corridor between the Nilgiris and Mysuru plateau.
corbett-tr|Corbett Tiger Reserve|tiger-reserve|29.55|78.77|1288|Bengal tiger;Asian elephant;Gharial|India's first national park (1936) on the Ramganga, where Project Tiger was launched in 1973.
kanha-tr|Kanha Tiger Reserve|tiger-reserve|22.28|80.61|2052|Bengal tiger;Hard-ground barasingha|Sal-and-meadow Maikal country that saved the hard-ground swamp deer from extinction.
manas-tr|Manas Tiger Reserve|tiger-reserve|26.72|91.00|2837|Bengal tiger;Golden langur;Pygmy hog;Bengal florican|Foothill grasslands on the Bhutan border; a World Heritage Site rich in rare species.
melghat-tr|Melghat Tiger Reserve|tiger-reserve|21.45|77.18|2768|Bengal tiger;Forest owlet|Rugged Satpura teak forests in Amravati district, among the original Project Tiger reserves.
palamau-tr|Palamau Tiger Reserve|tiger-reserve|23.88|84.17|1130|Bengal tiger;Asian elephant;Wolf|Chota Nagpur reserve around Betla, site of the world's first pugmark tiger census in 1932.
ranthambore-tr|Ranthambore Tiger Reserve|tiger-reserve|26.02|76.50|1411|Bengal tiger;Sloth bear;Mugger crocodile|Tigers prowl among lakes and a 10th-century fort where Aravalli meets Vindhya.
similipal-tr|Similipal Tiger Reserve|tiger-reserve|21.85|86.35|2750|Bengal tiger (incl. melanistic);Asian elephant;Mugger|Mayurbhanj's sal-clad massif, famous for pseudo-melanistic 'black' tigers and waterfalls.
sundarbans-tr|Sundarbans Tiger Reserve|tiger-reserve|21.95|88.85|2585|Bengal tiger;Saltwater crocodile;Irrawaddy dolphin|Mangrove delta of the Ganga-Brahmaputra whose tigers swim between tidal islands.
periyar-tr|Periyar Tiger Reserve|tiger-reserve|9.47|77.16|925|Bengal tiger;Asian elephant;Nilgiri tahr|Western Ghats forests around the Mullaperiyar lake, known for boat-borne elephant sightings.
sariska-tr|Sariska Tiger Reserve|tiger-reserve|27.32|76.43|1213|Bengal tiger;Caracal;Nilgai|Aravalli scrubland that lost all its tigers by 2005 and was restocked by relocation.
buxa-tr|Buxa Tiger Reserve|tiger-reserve|26.65|89.58|758|Asian elephant;Clouded leopard;Gaur|Dooars forest below the Bhutan hills with an old British-era fort.
indravati-tr|Indravati Tiger Reserve|tiger-reserve|19.00|80.70|2799|Wild water buffalo;Bengal tiger|Bastar's riverine forest and one of the last homes of the wild buffalo.
namdapha-tr|Namdapha Tiger Reserve|tiger-reserve|27.55|96.38|2053|Clouded leopard;Snow leopard;Hoolock gibbon;Red panda|Spans 200 m to 4,500 m and is the only park with four big cats.
dudhwa-tr|Dudhwa Tiger Reserve|tiger-reserve|28.50|80.65|2201|Bengal tiger;Greater one-horned rhino;Swamp deer|Terai grasslands near Nepal where Billy Arjan Singh hand-reared tigers.
kmtr|Kalakad-Mundanthurai Tiger Reserve|tiger-reserve|8.62|77.35|1602|Bengal tiger;Lion-tailed macaque;Nilgiri tahr|Tamil Nadu's oldest tiger reserve at the southern tip of the Ghats, source of the Tamiraparani.
valmiki-tr|Valmiki Tiger Reserve|tiger-reserve|27.33|84.13|900|Bengal tiger;Indian rhinoceros;Gaur|Bihar's only tiger reserve, contiguous with Chitwan in Nepal.
pench-mp-tr|Pench Tiger Reserve (Madhya Pradesh)|tiger-reserve|21.73|79.28|1180|Bengal tiger;Indian wild dog|Teak country thought to have inspired Kipling's Jungle Book.
tadoba-tr|Tadoba-Andhari Tiger Reserve|tiger-reserve|20.25|79.38|1727|Bengal tiger;Sloth bear;Indian wild dog|Maharashtra's oldest park, among the best places to see tigers in central India.
bandhavgarh-tr|Bandhavgarh Tiger Reserve|tiger-reserve|23.70|81.03|1536|Bengal tiger;Leopard|Fort-topped hills with one of the highest tiger densities; origin of the white tiger Mohan.
panna-tr|Panna Tiger Reserve|tiger-reserve|24.72|80.00|1578|Bengal tiger;Gharial;Indian vulture|Ken river gorges where tigers were re-introduced after local extinction in 2009.
dampa-tr|Dampa Tiger Reserve|tiger-reserve|23.70|92.40|988|Clouded leopard;Hoolock gibbon;Phayre's leaf monkey|Mizoram's largest protected area on the Bangladesh border.
bhadra-tr|Bhadra Tiger Reserve|tiger-reserve|13.70|75.63|1064|Bengal tiger;Gaur|Model reserve where whole villages volunteered to relocate outside.
pench-mh-tr|Pench Tiger Reserve (Maharashtra)|tiger-reserve|21.68|79.25|741|Bengal tiger;Leopard|The Maharashtra half of the Pench landscape, along the Pench river.
pakke-tr|Pakke Tiger Reserve|tiger-reserve|27.03|92.95|1198|Great hornbill;Bengal tiger;Clouded leopard|Known for its community-led hornbill nest adoption programme.
nameri-tr|Nameri Tiger Reserve|tiger-reserve|26.95|92.85|344|White-winged wood duck;Bengal tiger;Elephant|Jia Bhoroli river forests, a stronghold of the rare white-winged duck.
satpura-tr|Satpura Tiger Reserve|tiger-reserve|22.50|78.20|2133|Bengal tiger;Indian giant squirrel;Gaur|Pachmarhi plateau sandstone gorges; walking and canoe safaris allowed.
anamalai-tr|Anamalai Tiger Reserve|tiger-reserve|10.40|77.00|1479|Lion-tailed macaque;Nilgiri tahr;Bengal tiger|Ghats rainforest and shola with Kadar and Malasar forest communities.
udanti-sitanadi-tr|Udanti-Sitanadi Tiger Reserve|tiger-reserve|20.15|82.25|1842|Wild water buffalo;Bengal tiger|Twin sanctuaries in Chhattisgarh protecting the state animal, the wild buffalo.
satkosia-tr|Satkosia Tiger Reserve|tiger-reserve|20.60|84.85|964|Gharial;Mugger;Bengal tiger|The Mahanadi's 22-km gorge, a gharial breeding site.
kaziranga-tr|Kaziranga National Park & Tiger Reserve|tiger-reserve|26.66|93.36|1174|Greater one-horned rhinoceros;Wild water buffalo;Eastern swamp deer;Bengal tiger|Brahmaputra floodplain holding about two-thirds of the world's one-horned rhinos; a World Heritage Site.
achanakmar-tr|Achanakmar Tiger Reserve|tiger-reserve|22.50|81.75|914|Bengal tiger;Gaur;Sloth bear|Maikal sal forests forming part of the Achanakmar-Amarkantak biosphere.
kali-tr|Kali (Dandeli-Anshi) Tiger Reserve|tiger-reserve|15.10|74.50|1345|Black panther;Great hornbill;Bengal tiger|Kali river forests of Uttara Kannada, a hornbill and black panther haven.
sanjay-dubri-tr|Sanjay-Dubri Tiger Reserve|tiger-reserve|24.10|81.90|1675|Bengal tiger;Leopard|Sidhi district forests linked to Guru Ghasidas in Chhattisgarh.
mudumalai-tr|Mudumalai Tiger Reserve|tiger-reserve|11.57|76.55|689|Asian elephant;Bengal tiger;Gaur|Nilgiri junction reserve with a century-old elephant camp at Theppakadu.
nagarahole-tr|Nagarahole Tiger Reserve|tiger-reserve|12.05|76.15|1206|Bengal tiger;Asian elephant;Indian wild dog|Kabini backwaters forest with one of Asia's densest large-mammal populations.
parambikulam-tr|Parambikulam Tiger Reserve|tiger-reserve|10.43|76.78|644|Bengal tiger;Gaur;Nilgiri tahr|Home to the Kannimara teak, one of the oldest and largest teak trees.
sahyadri-tr|Sahyadri Tiger Reserve|tiger-reserve|17.30|73.75|1166|Bengal tiger;Indian giant squirrel;Gaur|Combines Koyna and Chandoli parks on the northern Western Ghats.
brt-tr|Biligiri Ranganathaswamy Temple Tiger Reserve|tiger-reserve|11.99|77.14|575|Asian elephant;Bengal tiger|Hills bridging Eastern and Western Ghats, home to the Soliga people.
kawal-tr|Kawal Tiger Reserve|tiger-reserve|19.15|78.95|2016|Bengal tiger;Sloth bear;Indian gaur|Godavari-basin forests in Telangana's Adilabad region.
sathyamangalam-tr|Sathyamangalam Tiger Reserve|tiger-reserve|11.60|77.25|1408|Asian elephant;Bengal tiger;Striped hyena|Moyar valley forests once roamed by the brigand Veerappan.
mukundra-tr|Mukundra Hills Tiger Reserve|tiger-reserve|24.85|75.85|760|Bengal tiger;Leopard|Twin parallel ridges near Kota along the Chambal.
nawegaon-nagzira-tr|Nawegaon-Nagzira Tiger Reserve|tiger-reserve|21.10|80.10|657|Bengal tiger;Indian wild dog|Lakes and teak forests of the eastern Vidarbha landscape.
nstr|Nagarjunasagar-Srisailam Tiger Reserve|tiger-reserve|16.10|78.95|3296|Bengal tiger;Indian pangolin;Mugger|Andhra Pradesh's Nallamala reserve on the Krishna gorge; its Telangana part became Amrabad Tiger Reserve after the 2014 split, so the two areas do not overlap.
amrabad-tr|Amrabad Tiger Reserve|tiger-reserve|16.35|78.75|2611|Bengal tiger;Leopard;Sloth bear|Telangana's half of the Nallamala (formerly part of Nagarjunasagar-Srisailam), with Chenchu forest communities.
pilibhit-tr|Pilibhit Tiger Reserve|tiger-reserve|28.70|80.05|730|Bengal tiger;Swamp deer|Terai reserve that won the TX2 award for doubling its tigers.
bor-tr|Bor Tiger Reserve|tiger-reserve|21.00|78.62|816|Bengal tiger;Leopard|Compact reserve near Wardha; its core is only about 138 km² of the 816 km² total.
rajaji-tr|Rajaji Tiger Reserve|tiger-reserve|30.05|78.15|1075|Asian elephant;Bengal tiger;King cobra|Shivalik forests between Haridwar and Dehradun, the north-western limit of Asian elephants.
orang-tr|Orang Tiger Reserve|tiger-reserve|26.55|92.30|492|Greater one-horned rhinoceros;Bengal tiger;Pygmy hog|Often called 'mini Kaziranga' on the Brahmaputra's north bank.
kamlang-tr|Kamlang Tiger Reserve|tiger-reserve|27.70|96.45|783|Clouded leopard;Snow leopard;Mishmi takin|Lohit district reserve with the Glow lake and all four big cats.
smtr|Srivilliputhur-Megamalai Tiger Reserve|tiger-reserve|9.65|77.50|1016|Grizzled giant squirrel;Bengal tiger|Ghats reserve protecting the grizzled giant squirrel and the Vaigai catchment.
ramgarh-vishdhari-tr|Ramgarh Vishdhari Tiger Reserve|tiger-reserve|25.55|75.55|1502|Bengal tiger;Leopard|Bundi reserve linking Ranthambore and Mukundra.
ranipur-tr|Ranipur Tiger Reserve|tiger-reserve|25.20|80.95|529|Bengal tiger;Sloth bear|Bundelkhand dry forests in Chitrakoot, notified in 2022.
veerangana-durgavati-tr|Veerangana Durgavati Tiger Reserve|tiger-reserve|23.40|79.40|2339|Bengal tiger;Indian wolf|Nauradehi plateau reserve in Sagar-Damoh, notified in 2023.
dholpur-karauli-tr|Dholpur-Karauli Tiger Reserve|tiger-reserve|26.55|77.25|1058|Bengal tiger;Gharial|Chambal ravine country notified in 2023.
ggtp-tr|Guru Ghasidas-Tamor Pingla Tiger Reserve|tiger-reserve|23.55|82.45|2829|Bengal tiger;Asian elephant|Northern Chhattisgarh's expansive reserve notified in 2024.
ratapani-tr|Ratapani Tiger Reserve|tiger-reserve|23.00|77.70|1271|Bengal tiger;Leopard|Teak forest at Bhopal's doorstep, includes the Bhimbetka shelters, notified in 2024.
madhav-tr|Madhav Tiger Reserve|tiger-reserve|25.45|77.75|1751|Bengal tiger;Mugger|Shivpuri lakeside forest declared India's 58th tiger reserve in 2025. Published totals range from about 1,650 to 1,751 km² (core about 355 km²).
gir-np|Gir National Park & Sanctuary|national-park|21.13|70.80|1412|Asiatic lion;Leopard;Chital|The last wild home of the Asiatic lion, whose numbers have grown to several hundred.
kuno-np|Kuno National Park|national-park|25.65|77.30|748|Cheetah;Leopard|Site of the world's first intercontinental cheetah translocation in 2022.
keoladeo-np|Keoladeo National Park|national-park|27.16|77.52|29|Sarus crane;Painted stork;Siberian crane (historic)|Former royal duck-shooting reserve at Bharatpur, now a World Heritage bird haven.
valley-of-flowers-np|Valley of Flowers National Park|national-park|30.73|79.60|87|Brahma kamal;Himalayan blue poppy;Snow leopard|High alpine meadow carpeted with blooms each monsoon; a World Heritage Site.
nanda-devi-np|Nanda Devi National Park|national-park|30.42|79.85|630|Snow leopard;Himalayan musk deer;Bharal|Glacier-ringed sanctuary below India's second-highest peak; a World Heritage Site.
great-himalayan-np|Great Himalayan National Park|national-park|31.75|77.55|754|Western tragopan;Himalayan tahr;Snow leopard|Kullu district wilderness of pheasants and alpine pasture; a World Heritage Site.
silent-valley-np|Silent Valley National Park|national-park|11.08|76.45|237|Lion-tailed macaque;Nilgiri langur|Pristine evergreen forest saved from a dam by a landmark 1980s campaign.
hemis-np|Hemis National Park|national-park|33.80|77.30|4400|Snow leopard;Bharal;Tibetan wolf|India's largest national park and one of the best places to track snow leopards.
khangchendzonga-np|Khangchendzonga National Park|national-park|27.70|88.30|1784|Red panda;Snow leopard;Himalayan monal|Sikkim's mixed World Heritage Site around the sacred third-highest peak.
keibul-lamjao-np|Keibul Lamjao National Park|national-park|24.50|93.82|40|Sangai (brow-antlered deer)|The world's only floating national park, on Loktak's phumdis.
eravikulam-np|Eravikulam National Park|national-park|10.16|77.07|97|Nilgiri tahr;Neelakurinji|Grassland plateau of Munnar holding the largest Nilgiri tahr population.
velavadar-np|Blackbuck National Park, Velavadar|national-park|22.05|72.03|34|Blackbuck;Lesser florican;Indian wolf|Grassland near Bhavnagar hosting huge harrier roosts in winter.
marine-np-kutch|Marine National Park, Gulf of Kutch|national-park|22.45|69.80|163|Dugong;Coral reefs;Sea turtles|India's first marine national park, with coral islands off Jamnagar.
desert-np|Desert National Park|national-park|26.65|70.55|3162|Great Indian bustard;Chinkara;Desert fox|Thar dunes and fossil wood beds near Jaisalmer, last refuge of the great Indian bustard.
dachigam-np|Dachigam National Park|national-park|34.13|74.95|141|Hangul (Kashmir stag);Himalayan black bear|Valley above Srinagar that shelters the critically endangered hangul.
kudremukh-np|Kudremukh National Park|national-park|13.25|75.25|600|Lion-tailed macaque;Malabar civet|Horse-face peak grasslands once scarred by iron mining.
bhitarkanika-np|Bhitarkanika National Park|national-park|20.70|87.00|145|Saltwater crocodile;Olive ridley turtle|Second-largest mangrove system in India, with giant estuarine crocodiles.
mgmnp|Mahatma Gandhi Marine National Park|national-park|11.55|92.60|281|Coral reefs;Hawksbill turtle;Dugong|Wandoor's coral islets south-west of Sri Vijaya Puram (Port Blair).
jaldapara-np|Jaldapara National Park|national-park|26.70|89.30|216|Greater one-horned rhinoceros;Asian elephant|Torsa river grasslands in the Dooars with the second-largest rhino population.
gorumara-np|Gorumara National Park|national-park|26.72|88.80|80|Indian rhinoceros;Gaur|Small Dooars park on the Murti and Jaldhaka rivers.
neora-valley-np|Neora Valley National Park|national-park|27.05|88.70|88|Red panda;Clouded leopard|Dense, little-visited Kalimpong forest with red pandas.
dibru-saikhowa-np|Dibru-Saikhowa National Park|national-park|27.65|95.35|340|Feral horse;White-winged wood duck|Brahmaputra island park famous for its feral horses.
nokrek-np|Nokrek National Park|national-park|25.50|90.33|48|Red panda;Hoolock gibbon;Wild citrus|Garo Hills peak preserving the wild ancestor of citrus.
balpakram-np|Balphakram National Park|national-park|25.25|90.80|220|Red panda;Asian elephant|Garo 'land of perpetual winds' with a canyon steeped in legend.
phawngpui-np|Phawngpui (Blue Mountain) National Park|national-park|22.65|93.03|50|Mrs Hume's pheasant;Serow|Mizoram's highest peak with orchids and rhododendrons.
mouling-np|Mouling National Park|national-park|28.60|95.00|483|Takin;Red panda|Upper Siang wilderness named after the red-sapped Mouling tree.
kanger-np|Kanger Ghati National Park|national-park|18.85|81.95|200|Hill myna;Bengal tiger|Bastar limestone caves (Kotumsar) and Tirathgarh falls.
gulf-of-mannar-np|Gulf of Mannar Marine National Park|national-park|9.15|79.15|560|Dugong;Coral reefs|Twenty-one islands and reefs off the Tamil coast.
gangotri-np|Gangotri National Park|national-park|31.00|79.05|2390|Snow leopard;Bharal;Himalayan monal|High catchment of the Ganga around the Gaumukh glacier snout.
pin-valley-np|Pin Valley National Park|national-park|31.95|78.05|675|Snow leopard;Siberian ibex|Cold desert park of Spiti.
sanjay-gandhi-np|Sanjay Gandhi National Park|national-park|19.22|72.91|104|Leopard;Kanheri caves|A forest park inside Mumbai with leopards and ancient Buddhist caves.
mollem-np|Bhagwan Mahavir (Mollem) National Park|national-park|15.35|74.25|107|Gaur;Black panther|Goa's largest protected area with the Dudhsagar falls.
papikonda-np|Papikonda National Park|national-park|17.45|81.55|1012|Bengal tiger;Gaur|Godavari gorge hills in the Eastern Ghats.
sri-venkateswara-np|Sri Venkateswara National Park|national-park|13.65|79.30|353|Golden gecko;Slender loris|Seshachalam hills around Tirupati with red sanders.
nilgiri-br|Nilgiri Biosphere Reserve|biosphere|11.40|76.70|5520|Asian elephant;Nilgiri tahr;Bengal tiger|India's first biosphere reserve (1986), spanning Tamil Nadu, Kerala and Karnataka; UNESCO MAB.
nanda-devi-br|Nanda Devi Biosphere Reserve|biosphere|30.40|79.80|5860|Snow leopard;Himalayan musk deer|Garhwal high-mountain reserve; UNESCO MAB.
nokrek-br|Nokrek Biosphere Reserve|biosphere|25.50|90.30|820|Red panda;Hoolock gibbon|Garo Hills reserve; UNESCO MAB.
gulf-of-mannar-br|Gulf of Mannar Biosphere Reserve|biosphere|9.10|79.10|10500|Dugong;Sea turtles;Corals|Marine reserve between India and Sri Lanka; UNESCO MAB.
sundarbans-br|Sundarbans Biosphere Reserve|biosphere|21.90|88.80|9630|Bengal tiger;Estuarine crocodile|World's largest mangrove delta reserve; UNESCO MAB.
manas-br|Manas Biosphere Reserve|biosphere|26.70|91.00|2837|Golden langur;Pygmy hog|Assam's Himalayan-foothill reserve.
great-nicobar-br|Great Nicobar Biosphere Reserve|biosphere|7.00|93.80|885|Nicobar megapode;Leatherback turtle;Saltwater crocodile|Tropical island rainforest home to Shompen people; UNESCO MAB.
similipal-br|Similipal Biosphere Reserve|biosphere|21.80|86.30|4374|Bengal tiger;Asian elephant|Odisha's forested massif; UNESCO MAB.
dibru-saikhowa-br|Dibru-Saikhowa Biosphere Reserve|biosphere|27.60|95.30|765|Feral horse;Gangetic dolphin|Upper Assam floodplain reserve.
dihang-dibang-br|Dehang-Debang Biosphere Reserve|biosphere|28.60|95.80|5112|Takin;Red panda;Mishmi takin|Arunachal's Siang and Dibang valleys, from tropical forest to snow.
pachmarhi-br|Pachmarhi Biosphere Reserve|biosphere|22.50|78.40|4981|Bengal tiger;Indian giant squirrel|Satpura highlands; UNESCO MAB.
khangchendzonga-br|Khangchendzonga Biosphere Reserve|biosphere|27.60|88.30|2620|Red panda;Snow leopard|Sikkim's high Himalaya; UNESCO MAB.
agasthyamalai-br|Agasthyamalai Biosphere Reserve|biosphere|8.60|77.20|3500|Lion-tailed macaque;Nilgiri tahr|Southern Ghats peak reserve with Kani tribal knowledge; UNESCO MAB.
achanakmar-amarkantak-br|Achanakmar-Amarkantak Biosphere Reserve|biosphere|22.60|81.70|3835|Bengal tiger;Gaur|Source region of the Narmada and Son; UNESCO MAB.
kutch-br|Great Rann of Kutch Biosphere Reserve|biosphere|23.90|70.50|12454|Indian wild ass;Greater flamingo|India's largest biosphere reserve on salt flats.
cold-desert-br|Cold Desert Biosphere Reserve|biosphere|32.20|77.90|7770|Snow leopard;Ibex|Lahaul-Spiti high-altitude desert, added to UNESCO's MAB network in 2025.
seshachalam-br|Seshachalam Biosphere Reserve|biosphere|13.80|79.20|4756|Red sanders;Slender loris|Eastern Ghats hills of Andhra Pradesh.
panna-br|Panna Biosphere Reserve|biosphere|24.60|80.00|2999|Bengal tiger;Gharial|Ken river landscape; UNESCO MAB.
chilika-ramsar|Chilika Lake|ramsar|19.70|85.35|1165|Irrawaddy dolphin;Flamingo|Asia's largest brackish-water lagoon and a winter magnet for migratory birds; India's first Ramsar site (1981).
keoladeo-ramsar|Keoladeo Ghana wetland|ramsar|27.17|77.53|29|Painted stork;Sarus crane|Bharatpur's wetland, designated Ramsar in 1981.
loktak-ramsar|Loktak Lake|ramsar|24.55|93.80|266|Sangai;Phumdis|Largest freshwater lake of the North-East with floating biomass islands.
wular-ramsar|Wular Lake|ramsar|34.36|74.60|189|Water birds;Fish|One of Asia's largest freshwater lakes, fed by the Jhelum.
sambhar-ramsar|Sambhar Lake|ramsar|26.97|75.08|240|Flamingo|India's largest inland salt lake, near Jaipur.
vembanad-ramsar|Vembanad-Kol Wetland|ramsar|9.60|76.40|1512|Water birds;Black clam|Kerala's longest lake and backwater system, setting of the boat races.
ashtamudi-ramsar|Ashtamudi Wetland|ramsar|8.98|76.58|61|Mangroves;Fish|Eight-armed estuary at Kollam.
harike-ramsar|Harike Wetland|ramsar|31.17|75.00|41|Indus river dolphin (nearby);Water birds|Reservoir at the Beas-Sutlej confluence.
tso-moriri-ramsar|Tso Moriri|ramsar|32.90|78.30|120|Bar-headed goose;Black-necked crane|High-altitude Ladakh lake at 4,500 m.
hokera-ramsar|Hokersar Wetland|ramsar|34.08|74.70|14|Migratory ducks|Wetland near Srinagar, the 'queen of wetlands' of Kashmir.
renuka-ramsar|Renuka Wetland|ramsar|30.61|77.45|0.2|Fish;Turtles|Smallest Indian Ramsar site at designation, a sacred lake in Sirmaur.
chandertal-ramsar|Chandertal Wetland|ramsar|32.48|77.62|0.5|Snow leopard (region);Water birds|Crescent 'moon lake' in Lahaul-Spiti.
pong-ramsar|Pong Dam Lake|ramsar|32.00|76.05|156|Bar-headed goose|Beas reservoir hosting thousands of winter waterfowl.
deepor-beel-ramsar|Deepor Beel|ramsar|26.12|91.65|40|Greater adjutant stork;Water birds|Guwahati's old Brahmaputra channel wetland.
rudrasagar-ramsar|Rudrasagar Lake|ramsar|23.50|91.32|2.4|Fish;Water birds|Tripura lake with the Neermahal water palace.
upper-ganga-ramsar|Upper Ganga River (Brijghat-Narora)|ramsar|28.50|78.30|265|Gangetic dolphin;Gharial|An 85-km stretch of the Ganga with dolphins and turtles.
ekw-ramsar|East Kolkata Wetlands|ramsar|22.55|88.45|125|Fishponds;Water birds|Sewage-fed fisheries that naturally treat Kolkata's wastewater.
bhoj-ramsar|Bhoj Wetland|ramsar|23.25|77.37|32|Sarus crane;Water birds|Bhopal's upper and lower lakes, dating to Raja Bhoja.
point-calimere-ramsar|Point Calimere|ramsar|10.30|79.85|385|Greater flamingo;Blackbuck|Coastal wetland and sanctuary at Kodiyakkarai.
kolleru-ramsar|Kolleru Lake|ramsar|16.62|81.20|901|Grey pelican;Water birds|Large freshwater lake between the Godavari and Krishna deltas.
nalsarovar-ramsar|Nalsarovar|ramsar|22.80|72.03|123|Flamingo;Pelicans|Gujarat's largest wetland bird sanctuary.
sultanpur-ramsar|Sultanpur National Park|ramsar|28.46|76.89|1.4|Siberian crane (historic);Bar-headed goose|Bird park near Gurugram.
sundarbans-ramsar|Sundarban Wetland|ramsar|21.85|88.70|4230|Bengal tiger;Mangroves|India's largest Ramsar site.
bhitarkanika-ramsar|Bhitarkanika Mangroves|ramsar|20.75|86.90|650|Saltwater crocodile;Mangroves|Odisha mangroves at the Brahmani-Baitarani mouth.
lonar-ramsar|Lonar Lake|ramsar|19.98|76.51|4.3|Meteorite crater;Alkaline lake|Saline lake in an impact crater about 50,000 years old.
nandur-ramsar|Nandur Madhameshwar|ramsar|20.00|74.12|14|Water birds|Maharashtra's first Ramsar site, on the Godavari.
pallikaranai-ramsar|Pallikaranai Marsh|ramsar|12.94|80.21|12|Water birds|Chennai's urban freshwater marsh.
kabartal-ramsar|Kabartal Wetland|ramsar|25.62|86.13|26|Migratory birds|Bihar's first Ramsar site, an oxbow lake in Begusarai.
"""
PEAKS = """Kangchenjunga|27.703|88.147|8586
Nanda Devi|30.376|79.971|7816
Kamet|30.920|79.592|7756
Saltoro Kangri|35.399|76.848|7742
Saser Kangri I|34.867|77.752|7672
Saser Kangri II East|34.806|77.806|7518
Mamostong Kangri|35.142|77.578|7516
Jongsong Peak|27.881|88.136|7462
Kabru North|27.633|88.117|7412
Rimo I|35.355|77.368|7385
Abi Gamin|30.933|79.603|7355
Mana Peak|30.881|79.616|7272
Mukut Parvat|30.949|79.570|7242
Chaukhamba I|30.749|79.288|7138
Nun|33.980|76.020|7135
Trisul I|30.311|79.777|7120
Satopanth|30.850|79.210|7075
Kun|34.010|76.050|7077
Dunagiri|30.516|79.833|7066
Kangto|27.860|92.530|7060
Siniolchu|27.690|88.420|6888
Panchachuli II|30.220|80.420|6904
Kedarnath|30.790|79.060|6940
Changabang|30.497|79.925|6864
Nanda Kot|30.280|80.070|6861
Reo Purgyil|31.880|78.740|6816
Pandim|27.570|88.220|6691
Shivling|30.880|79.060|6543
Gorichen|27.320|92.150|6488
Bandarpunch|31.000|78.550|6316
Saramati|25.740|95.030|3826
Sandakphu|27.106|88.001|3636
Japfu|25.600|94.080|3048
Anamudi|10.170|77.060|2695
Doddabetta|11.400|76.730|2637
Phawngpui|22.630|93.040|2157
Mullayanagiri|13.390|75.720|1930
Shillong Peak|25.550|91.880|1965
Guru Shikhar|24.650|72.780|1722
Arma Konda|18.217|82.717|1680
Kalsubai|19.600|73.710|1646
Mahendragiri|18.970|84.370|1501
Dhupgarh|22.450|78.370|1350
Saddle Peak|13.160|93.020|732"""
PASSES = """Karakoram Pass|35.513|77.823|5540
Khardung La|34.278|77.604|5359
Umling La|32.700|79.300|5798
Marsimik La|34.170|78.530|5582
Mana Pass|31.070|79.420|5545
Chang La|34.040|77.930|5360
Tanglang La|33.510|77.770|5328
Lipulekh|30.230|81.030|5200
Niti Pass|30.970|79.880|5068
Baralacha La|32.760|77.420|4890
Kunzum Pass|32.400|77.640|4551
Pensi La|33.870|76.350|4400
Nathu La|27.386|88.831|4310
Jelep La|27.370|88.860|4267
Sela Pass|27.505|92.105|4170
Rohtang Pass|32.372|77.247|3978
Shipki La|31.820|78.750|3930
Zoji La|34.280|75.470|3528
Banihal Pass|33.480|75.180|2832
Bomdi La|27.270|92.420|2700
Diphu Pass|28.170|97.380|4587"""
parks=[]
for line in PARKS.strip().splitlines():
    i,n,k,la,lo,a,f,b=line.split("|")
    parks.append({"id":i,"name":n,"kind":k,"lat":float(la),"lon":float(lo),"areaKm2":float(a),"flagship":[x.strip() for x in f.split(";")],"blurb":b})
def pk(s): return [{"name":n,"lat":float(a),"lon":float(b),"elevationM":int(e)} for n,a,b,e in (l.split("|") for l in s.splitlines())]
d={"parks":parks,"peaks":pk(PEAKS),"passes":pk(PASSES)}
json.dump(d,open(__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'..','nature.json'),'w'),indent=1,ensure_ascii=False)
from collections import Counter
print(Counter(p["kind"] for p in parks), len(d["peaks"]), len(d["passes"]))
