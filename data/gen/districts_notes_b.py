# Curated district notes, part B (LA..PY). Same format as districts_notes_a.py.
RAW = """
LA changthang|Pangong and Tso Moriri lakes; Changpa herders and pashmina goats; Hanle dark-sky observatory|barley|pashmina, solar
LA drass|Among the coldest inhabited places in India; Kargil War Memorial|barley|tourism
LA sankoo|Suru valley villages below the Nun-Kun massif|barley|agriculture, tourism
LA kargil|Suru valley; Kargil town on the old Leh-Srinagar route|barley, apricot|tourism, hydro
LA leh|Leh Palace; Hemis and Thiksey monasteries; Khardung La|barley, apricot|tourism, solar
LA nubra|Sand dunes and Bactrian camels of Hunder; Diskit monastery; road to Siachen|barley, apricot|tourism
LA sham|Lamayuru and Alchi monasteries; Indus 'Sham' valley apricots|apricot, barley|tourism
LA zanskar|Padum; the frozen-river Chadar trek; Phugtal monastery|barley|tourism
LD lakshadweep|Coral atolls; Agatti and Bangaram lagoons; Kavaratti|coconut|fishing (tuna), coir, tourism
MH ahilyanagar|Shirdi Sai Baba and Shani Shingnapur; Ralegan Siddhi; cooperative sugar movement|sugarcane, onion|sugar, dairy
MH akola|Cotton market of western Vidarbha; Narnala fort|cotton, soybean|ginning, dal mills
MH amravati|Melghat tiger reserve; Chikhaldara hill station|cotton, oranges|textiles
MH beed|Parli Vaijnath jyotirlinga|cotton, sugarcane|sugar, power (Parli)
MH bhandara|District of lakes; Nagzira sanctuary|paddy|ordnance, manganese
MH buldhana|Lonar crater lake; Sindkhed Raja, Jijabai's birthplace|cotton, soybean|agriculture
MH chandrapur|Tadoba-Andhari tiger reserve; coal and the Chandrapur super thermal plant|cotton, paddy|coal, power, cement
MH chhatrapati-sambhajinagar|Ajanta and Ellora caves (UNESCO); Bibi Ka Maqbara; Paithani silk|cotton, maize|automobiles, breweries
MH dharashiv|Tuljapur Bhavani temple; Naldurg fort|soybean, jowar|sugar
MH dhule|Laling fort; Songir|cotton, onion|textiles
MH gadchiroli|Forests and Madia Gond villages; iron ore at Surjagad|paddy|forest produce, mining
MH gondiya|Rice city of Maharashtra; Navegaon-Nagzira tiger reserve|paddy|rice mills
MH hingoli|Aundha Nagnath jyotirlinga|turmeric, soybean|turmeric market
MH jalgaon|Banana capital of India; gateway to Ajanta|banana, cotton|drip irrigation, food processing
MH jalna|Seed capital of India; sweet lime|cotton, sweet lime|seeds, steel re-rolling
MH kolhapur|Mahalakshmi temple; Kolhapuri chappals (GI) and jaggery|sugarcane|foundries, sugar, textiles
MH latur|Latur pattern coaching; 1993 earthquake memory|soybean, pulses|dal mills, oil mills
MH mumbai-city|India's financial capital: Gateway of India, CSMT and Art Deco Mumbai (UNESCO)||finance, port, services
MH mumbai-suburban|Bollywood's Film City; Sanjay Gandhi National Park; Kanheri caves||film, aviation, services
MH nagpur|Orange City; zero mile centre of India; Deekshabhoomi|oranges, cotton|logistics, MIHAN
MH nanded|Takht Sachkhand Sri Hazur Sahib|soybean, cotton|agriculture
MH nandurbar|Toranmal plateau; Bhil tribal heartland|cotton, jowar|agriculture
MH nashik|Wine capital of India; Trimbakeshwar jyotirlinga; Kumbh Mela city|grapes, onion|wine, HAL, currency press
MH palghar|Warli painting (GI); Tarapur atomic power station; Dahanu chikoo|chikoo, paddy|chemicals, nuclear power
MH parbhani|Jintur Jain caves; Vasantrao Naik agricultural university|cotton, soybean|agriculture
MH pune|Shaniwar Wada; Oxford of the East; auto and IT hub|sugarcane, grapes|automobiles, IT, education
MH raigad|Raigad fort, Shivaji's capital; JNPA container port at Uran; Alibag beaches|paddy, mango|port, chemicals
MH ratnagiri|Alphonso (Hapus) mangoes (GI); Ganpatipule|mango, cashew|fishing, mango processing
MH sangli|Turmeric capital of Maharashtra; grapes and raisins|turmeric, grapes|sugar, raisins
MH satara|Kaas Plateau flowers (UNESCO natural site part); Mahabaleshwar strawberries|strawberry, sugarcane|tourism
MH sindhudurg|Sindhudurg sea fort; Tarkarli beach and scuba|mango, cashew|tourism, fishing
MH solapur|Solapuri chaddar (GI) terry towels; Pandharpur Vitthal temple|jowar, pomegranate|textiles
MH thane|Lake city; Yeoor hills; Bhiwandi power looms and warehouses|paddy|textiles, warehousing
MH wardha|Sevagram Ashram, Gandhi's home from 1936|cotton, soybean|ginning
MH washim|Jain tirtha of Shirpur|soybean, cotton|agriculture
MH yavatmal|Cotton country of Vidarbha|cotton, soybean|ginning
ML east-garo-hills|Williamnagar; Nokrek's foothills|paddy, cashew|coal
ML east-jaintia-hills|Krang Suri falls; coal and limestone|areca|cement, coal
ML east-khasi-hills|Shillong, Scotland of the East; Cherrapunji and Mawsynram rainfall; living root bridges|potato, pineapple|tourism, services
ML eastern-west-khasi-hills|Mairang plateau|potato, broom grass|agriculture
ML north-garo-hills|Resubelpara foothills|paddy, cashew|agriculture
ML ri-bhoi|Umiam Lake; Byrnihat industrial belt|pineapple, ginger|cement, steel
ML south-garo-hills|Balpakram canyon; Siju caves|cashew|coal
ML south-west-garo-hills|Ampati; Bangladesh border plains|paddy, cashew|agriculture
ML south-west-khasi-hills|Mawkyrwat; Khasi uplands|broom grass, potato|agriculture
ML west-garo-hills|Tura; Nokrek National Park (biosphere)|cashew, paddy|agriculture
ML west-jaintia-hills|Jowai; Dawki's clear Umngot river; Nartiang monoliths|areca, turmeric (Lakadong)|turmeric, limestone
ML west-khasi-hills|Nongstoin; Langshiang falls|potato|agriculture
MN bishnupur|Loktak Lake and Keibul Lamjao, the world's only floating national park|paddy|fishing
MN chandel|Gateway to Moreh on the Myanmar border|paddy|forest produce
MN churachandpur|Khuga dam; Paite-Hmar hill country|paddy, ginger|handloom
MN imphal-east|Shree Govindajee temple beside the old palace|paddy|handloom, trade
MN imphal-west|Kangla Fort; Ima Keithel, the women-run market|paddy|trade, services
MN jiribam|Barak valley gateway, linked to Assam by rail|paddy|trade
MN kakching|Kakching Garden and model town|paddy|agriculture
MN kamjong|Remote eastern hills on the Myanmar border|millets|forest produce
MN kangpokpi|Kangpokpi on NH-2 to Dimapur|paddy, ginger|agriculture
MN noney|Noney; the Jiribam-Imphal railway's tall Ijai bridge|paddy|agriculture
MN pherzawl|Southern hill district on the Mizoram border|paddy|forest produce
MN senapati|Mao and Maram Naga hills; Dzukou approaches|potato, paddy|agriculture
MN tamenglong|Barak waterfall; Zeliangrong orange belt|oranges, paddy|horticulture
MN tengnoupal|Moreh border trade town|paddy|border trade
MN thoubal|Khongjom war memorial (1891)|paddy|handloom
MN ukhrul|Shirui lily and Shirui Kashong peak|paddy, kachai lemon|horticulture
MP agar-malwa|Baijnath Mahadev temple; Malwa farmland|soybean, wheat|agriculture
MP alirajpur|Bhil and Bhilala tribal country; Kathiwada mango|maize|forest produce
MP anuppur|Amarkantak, source of the Narmada and Son|paddy|coal, paper (Amlai)
MP ashoknagar|Chanderi's neighbour; Tumain|wheat, soybean|agriculture
MP balaghat|Kanha tiger reserve (south); Malanjkhand copper mine|paddy|copper, manganese
MP barwani|Bawangaja giant Jain statue|cotton, banana|agriculture
MP betul|Teak forests of the Satpura; Muktagiri Jain shrine|wheat, soybean|forest produce
MP bhind|Chambal ravines; Ater fort|mustard, wheat|agriculture
MP bhopal|City of Lakes; Bhimbetka rock shelters (UNESCO) nearby; Taj-ul-Masajid|wheat|BHEL, services
MP burhanpur|Asirgarh fort; banana and power looms|banana, cotton|textiles
MP chhatarpur|Khajuraho temples (UNESCO)|wheat|tourism
MP chhindwara|Patalkot valley; Pench (part); coal|maize, oranges|coal
MP damoh|Kundalpur Jain tirtha|wheat|cement
MP datia|Datia palace; Pitambara Peeth|wheat|pilgrimage
MP dewas|Chamunda hill; currency note press|soybean, wheat|bank note press, industry
MP dhar|Mandu's Jahaz Mahal; Bagh prints (GI); Pithampur auto hub|soybean, cotton|automobiles, pharma
MP dindori|Gond and Baiga villages; Kodo-kutki millets|millets|forest produce
MP guna|Fertiliser plant (Vijaipur); Bajrang garh|soybean, coriander|fertilisers, gas pipeline
MP gwalior|Gwalior fort; Tansen's tomb; Scindia palace|wheat, mustard|engineering, services
MP harda|Handia and the Narmada plains|soybean, wheat|agriculture
MP indore|Cleanest city of India for years; Rajwada; poha-jalebi street food|soybean, wheat|pharma, IT, trade
MP jabalpur|Marble Rocks of Bhedaghat; Dhuandhar falls; ordnance factories|wheat, peas|defence, services
MP jhabua|Bhagoria festival; Kadaknath chicken (GI)|maize|poultry
MP katni|Limestone city; Bandhavgarh's gateway|paddy|cement, lime
MP khandwa|Omkareshwar jyotirlinga; Indira Sagar dam|cotton, soybean|hydro, power
MP khargone|Maheshwar's ghats and Maheshwari saris (GI)|cotton, chilli|handloom
MP maihar|Sharda Devi temple on Trikuta hill; Maihar gharana of music|wheat|cement
MP mandla|Kanha tiger reserve (north); Narmada's meanders|paddy|forest produce
MP mandsaur|Pashupatinath temple; opium poppy (licensed) and garlic|garlic, soybean|slate pencils
MP mauganj|Vindhyan plateau north of Rewa|wheat, paddy|agriculture
MP morena|Bateshwar temple group; Chambal gharial sanctuary|mustard|stone
MP narmadapuram|Pachmarhi hill station and Satpura tiger reserve|wheat, soybean|security paper mill
MP narsinghpur|Narmada valley pulses and sugarcane|pigeon pea, sugarcane|sugar, jaggery
MP neemuch|Licensed opium (CBN factory); CRPF birthplace|opium poppy, garlic|alkaloids
MP niwari|Orchha's Ram Raja temple and Bundela palaces|wheat|tourism
MP pandhurna|Gotmar mela stone-pelting fair|cotton, oranges|ginning
MP panna|Diamond mines (NMDC); Panna tiger reserve|wheat|diamonds
MP raisen|Sanchi stupa (UNESCO); Bhimbetka (UNESCO)|wheat, soybean|tourism
MP rajgarh|Narsinghgarh's 'Kashmir of Malwa'|soybean|agriculture
MP ratlam|Ratlami sev and gold market|soybean|chemicals, trade
MP rewa|White tigers' origin; Rewa ultra mega solar park|paddy, wheat|solar, cement
MP sagar|Lakha Banjara lake; Dr Hari Singh Gour University|wheat, pulses|beedi
MP satna|Cement city of MP; Chitrakoot (part)|wheat|cement
MP sehore|Sharbati wheat; Budhni on the Narmada|wheat, soybean|agro-processing
MP seoni|Pench tiger reserve, Kipling's Jungle Book country|paddy, maize|forest produce
MP shahdol|Coal-bed methane; Baiga tribal country|paddy|coal
MP shajapur|Malwa wheat and onion belt|soybean, onion|agriculture
MP sheopur|Kuno National Park, home of India's reintroduced cheetahs|mustard, wheat|eco-tourism
MP shivpuri|Madhav National Park (tiger reserve 2025); Scindia chhatris|wheat, groundnut|tourism
MP sidhi|Sanjay-Dubri tiger reserve; Son gharial sanctuary|paddy|forest produce
MP singrauli|Energy capital: coal and super-thermal power stations|paddy|coal, power
MP tikamgarh|Kundeshwar temple; Bundelkhand ponds|wheat, groundnut|agriculture
MP ujjain|Mahakaleshwar jyotirlinga; Simhastha Kumbh; Vedha Shala observatory|soybean, wheat|pilgrimage
MP umaria|Bandhavgarh tiger reserve|paddy|coal
MP vidisha|Udayagiri caves; Heliodorus pillar|wheat, soybean|agriculture
MZ aizawl|State capital on a ridge; Solomon's Temple|ginger, oranges|services, bamboo
MZ champhai|Rice bowl of Mizoram; Rih Dil lake across the Myanmar border|paddy, grapes|border trade, wine
MZ hnahthial|Bamboo forests south of Lunglei|ginger, chilli|bamboo
MZ khawzawl|Eastern Mizoram hill town|ginger, oranges|horticulture
MZ kolasib|Tuirial and Bairabi on the Assam border|paddy, oil palm|hydro
MZ lawngtlai|Ngengpui and the Kaladan transit project|paddy|forest produce
MZ lunglei|Mizoram's second town; bamboo|ginger, chilli|bamboo
MZ mamit|Dampa tiger reserve|paddy, oil palm|forest produce
MZ saitual|Tamdil lake|oranges, ginger|horticulture
MZ serchhip|Most literate district of India (Census 2011)|paddy, ginger|agriculture
MZ siaha|Palak Dil lake; Mara people|paddy|forest produce
NL chumoukedima|Foothill gateway on the Dimapur-Kohima road; Triple Falls|paddy, pineapple|trade
NL dimapur|Nagaland's commercial hub; Kachari ruins|paddy, pineapple|trade, rail head
NL kiphire|Saramati peak, Nagaland's highest|millets|forest produce
NL kohima|State capital; Kohima War Cemetery; Hornbill Festival at Kisama|paddy|services, tourism
NL longleng|Phom Naga villages|paddy, millets|forest produce
NL meluri|Shilloi lake; Pochury Naga country|paddy|forest produce
NL mokokchung|Ao Naga cultural heartland; Ungma village|paddy, oranges|services
NL mon|Konyak Naga headhunter heritage; Longwa village straddling Myanmar|paddy|forest produce
NL niuland|Foothill plains east of Dimapur|paddy|agriculture
NL noklak|Remote Khiamniungan Naga country on the Myanmar border|millets|forest produce
NL peren|Ntangki National Park|paddy|forest produce
NL phek|Chakhesang terraced rice and Pfutsero cold plateau|paddy|horticulture
NL shamator|Yimkhiung Naga hills|millets|forest produce
NL tseminyu|Rengma Naga country|paddy|agriculture
NL tuensang|Largest Naga district of old; Chang and Sangtam villages|paddy, millets|forest produce
NL wokha|Amur falcon roost at Doyang reservoir|paddy|hydro
NL zunheboto|Sumi Naga heartland; Satoi range|paddy|forest produce
OR angul|Talcher coalfields and NALCO smelter|paddy|aluminium, coal, power
OR balangir|Patnagarh's Sambalpuri handloom; Ranipur-Jharial temples|paddy, pulses|handloom
OR baleshwar|Chandipur beach and missile test range|paddy|fishing, defence testing
OR bargarh|Dhanu Jatra, a town-wide open-air theatre; rice bowl of Odisha|paddy|rice mills, handloom
OR bhadrak|Dhamra port; Aradi Akhandalamani temple|paddy|port, ferro-alloys
OR boudh|Boudh's Buddha statue on the Mahanadi|paddy|agriculture
OR cuttack|Silver City: tarakasi filigree (GI); Barabati fort; Bali Jatra|paddy|trade, steel
OR debagarh|Pradhanpat falls|paddy|forest produce
OR dhenkanal|Joranda Mahima cult; Kapilas temple|paddy|steel
OR gajapati|Paralakhemundi palace; Mahendragiri peak|paddy, cashew|agriculture
OR ganjam|Gopalpur beach; Rushikulya olive ridley nesting|paddy|fishing, salt
OR jagatsinghapur|Paradip port and refinery|paddy|port, oil refining, fertiliser
OR jajpur|Kalinganagar steel hub; Biraja temple|paddy|steel, chromite
OR jharsuguda|Vedanta aluminium smelter; Veer Surendra Sai airport|paddy|aluminium, power
OR kalahandi|Rice-surplus now; Asurgarh fort|paddy, cotton|agriculture
OR kandhamal|Daringbadi 'Kashmir of Odisha'; Kandhamal haldi (GI)|turmeric, ginger|agriculture
OR kendrapara|Bhitarkanika mangroves and saltwater crocodiles; Gahirmatha turtle beach|paddy, coconut|fishing
OR kendujhar|Iron ore; Gonasika source of the Baitarani|paddy|iron ore, manganese
OR khordha|Bhubaneswar, Temple City and state capital; Lingaraja temple; Chilika (part)|paddy|IT, services
OR koraput|Koraput Kala Jeera rice (GI); HAL Sunabeda; Deomali peak|paddy, millets|aluminium (NALCO Damanjodi)
OR malkangiri|Balimela and Bonda hill tribes|paddy, millets|forest produce
OR mayurbhanj|Similipal tiger reserve; Mayurbhanj Chhau|paddy|forest produce
OR nabarangapur|Maize district of Odisha|maize, paddy|agriculture
OR nayagarh|Nayagarh kanteimundi brinjal (GI); Odagaon temple|paddy|agriculture
OR nuapada|Sunabeda sanctuary|paddy|forest produce
OR puri|Jagannath temple and Rath Yatra; Konark Sun temple (UNESCO); Chilika lake|paddy, coconut|tourism, handicrafts
OR rayagada|Dongria Kondh of the Niyamgiri hills|paddy, millets|paper (JK Paper)
OR sambalpur|Sambalpuri ikat saris (GI); Hirakud dam|paddy|handloom, aluminium
OR subarnapur|Sonepur's many temples and Sonepuri silk saris|paddy|handloom
OR sundargarh|Rourkela Steel Plant; hockey nursery|paddy|steel, coal
PB amritsar|Golden Temple (Harmandir Sahib); Jallianwala Bagh; Wagah-Attari border|wheat, paddy|textiles, tourism
PB barnala|Malwa cotton and wheat|wheat, cotton|textiles
PB bathinda|Qila Mubarak; refinery and thermal plants|cotton, wheat|oil refining
PB faridkot|Baba Farid's city|wheat, paddy|agriculture
PB fatehgarh-sahib|Gurdwara Fatehgarh Sahib; Mandi Gobindgarh steel town|wheat, paddy|steel re-rolling
PB fazilka|Kinnow citrus orchards|kinnow, cotton|agro-processing
PB firozpur|Hussainiwala memorial to Bhagat Singh|wheat, paddy|agriculture
PB gurdaspur|Kartarpur corridor at Dera Baba Nanak|wheat, sugarcane|sugar
PB hoshiarpur|Shivalik foothill orchards; NRI villages|maize, wheat|furniture
PB jalandhar|Sports goods capital of India|wheat, potato|sports goods, leather
PB kapurthala|Paris-inspired palace; Rail Coach Factory|wheat, paddy|rail coaches
PB ludhiana|Manchester of India: hosiery, bicycles; Punjab Agricultural University|wheat, paddy|hosiery, bicycles, auto parts
PB malerkotla|Punjab's only Muslim-majority town; Haider Shaikh dargah|wheat, paddy|agriculture
PB mansa|Cotton belt of south Punjab|cotton, wheat|ginning
PB moga|Nestle milk plant; dairy hub|wheat, paddy|dairy
PB pathankot|Gateway to J&K and Himachal; Shahpur Kandi dam|wheat, maize|transport
PB patiala|Qila Mubarak and Patiala peg and salwar|wheat, paddy|services
PB rupnagar|Harappan Ropar; Anandpur Sahib (Takht Kesgarh Sahib)|wheat, maize|power
PB sahibzada-ajit-singh-nagar|Mohali cricket stadium; IT and pharma city|wheat|IT, pharma
PB sangrur|Sunam and Malwa farmland|wheat, paddy|agriculture
PB shaheed-bhagat-singh-nagar|Khatkar Kalan, Bhagat Singh's ancestral village|wheat, maize|agriculture
PB sri-muktsar-sahib|Battle of Khidrana; Maghi mela|cotton, wheat|agriculture
PB tarn-taran|Gurdwara Darbar Sahib Tarn Taran, largest sarovar|wheat, paddy|agriculture
PY karaikal|Karaikal port; Karaikal Ammaiyar temple|paddy|port, natural gas
PY puducherry|French Quarter; Auroville; Sri Aurobindo Ashram; former French enclaves of Mahe (Malabar coast) and Yanam (Godavari delta)|paddy, coconut|tourism, industry, fishing
"""
