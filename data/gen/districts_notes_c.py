# Curated district notes, part C (RJ..WB). Same format as districts_notes_a.py.
RAW = """
RJ ajmer|Ajmer Sharif dargah of Khwaja Moinuddin Chishti; Pushkar lake and camel fair|maize, mustard|marble, textiles
RJ alwar|Sariska tiger reserve; Bala Quila; Bhangarh ruins|mustard, wheat|stone, mustard oil
RJ balotra|Balotra block prints and the Tilwara cattle fair|cumin, bajra|textile printing
RJ banswara|City of a hundred islands on the Mahi; Mahi dam|maize, paddy|textiles (polyester yarn)
RJ baran|Shahabad forests; Sita Bari|soybean, coriander|power
RJ barmer|Oil fields of the Mangala/Bhagyam basin; Kiradu temples|bajra, cumin|oil and gas, lignite power
RJ beawar|Beawar's tilpatti sweet; old wool and cotton market town|maize|cement, textiles
RJ bharatpur|Keoladeo National Park (UNESCO); Lohagarh fort|mustard, wheat|agro-processing
RJ bhilwara|Textile city of India: suiting and synthetic yarn|maize, wheat|textiles, zinc (Rampura Agucha)
RJ bikaner|Junagarh fort; Karni Mata rat temple; bhujia (GI) and camel research|moth bean, groundnut|snacks, wool, gypsum
RJ bundi|Stepwells and Bundi murals; Ramgarh Vishdhari tiger reserve|paddy, soybean|sandstone
RJ chittorgarh|Chittorgarh fort (UNESCO, Hill Forts of Rajasthan)|maize, opium poppy (licensed)|cement, zinc smelting
RJ churu|Tal Chhapar blackbuck sanctuary; painted havelis|bajra, moth bean|agriculture
RJ dausa|Abhaneri's Chand Baori stepwell; Mehandipur Balaji|bajra, mustard|stone carving
RJ deeg|Deeg water palaces and fountains|mustard, wheat|tourism
RJ dhaulpur|Red-sandstone quarries (Dholpur stone); Chambal ravines|mustard, wheat|sandstone
RJ didwana-kuchaman|Makrana marble, used in the Taj Mahal; Sambhar salt lake (part); Kuchaman fort|bajra, cumin|marble, salt
RJ dungarpur|Juna Mahal; Gaib Sagar lake|maize|soapstone
RJ hanumangarh|Kalibangan Harappan site; Bhatner fort|cotton, wheat|agriculture
RJ jaipur|Pink City (UNESCO); Amber fort, Hawa Mahal, Jantar Mantar (UNESCO)|bajra, mustard|gems and jewellery, tourism, blue pottery
RJ jaisalmer|Golden fort (UNESCO); Sam dunes; Desert National Park and great Indian bustard|bajra, guar|tourism, wind and solar, yellow stone
RJ jalore|Jalore granite; Sundha Mata temple|cumin, isabgol|granite
RJ jhalawar|Gagron water fort (UNESCO); oranges of Jhalawar|oranges, soybean|power
RJ jhunjhunu|Shekhawati painted havelis; Khetri copper|bajra, mustard|copper mining
RJ jodhpur|Blue City; Mehrangarh fort; Umaid Bhawan|bajra, cumin|handicrafts, guar gum
RJ karauli|Kaila Devi temple; Karauli red stone|mustard, wheat|sandstone
RJ khairthal-tijara|Tijara Jain temple and fort; Bhiwadi-Neemrana industrial belt|mustard, wheat|automobiles, manufacturing
RJ kota|Coaching capital of India; Chambal river front; Kota doria saris (GI)|soybean, coriander|education, power, fertilisers
RJ kotputli-behror|Neemrana fort palace; Kotputli cement|bajra, mustard|cement, manufacturing
RJ nagaur|Nagaur cattle fair; kasuri methi; Ahhichatragarh fort|bajra, fenugreek|spice processing
RJ pali|Ranakpur Jain temple; Pali textile printing|cotton|textile dyeing, cement
RJ phalodi|Khichan's demoiselle cranes; record summer heat|bajra|salt, solar
RJ pratapgarh|Thewa glass-gold jewellery (GI); Sita Mata sanctuary|maize, opium poppy (licensed)|handicrafts
RJ rajsamand|Kumbhalgarh fort (UNESCO); Nathdwara's Shrinathji; Rajsamand lake|maize|marble
RJ salumbar|Jaisamand lake, among India's largest artificial lakes|maize|agriculture
RJ sawai-madhopur|Ranthambore tiger reserve and fort (UNESCO)|mustard, guava|tourism
RJ sikar|Khatu Shyam temple; Shekhawati frescoes; Harshnath|bajra, onion|agriculture
RJ sirohi|Mount Abu and the Dilwara Jain temples|wheat|tourism, marble
RJ sri-ganganagar|Food basket of Rajasthan via the Ganga canal; kinnow|wheat, cotton, kinnow|ginning, sugar
RJ tonk|Nawabi heritage; Arabic-Persian research institute; Bisalpur dam|mustard, wheat|slate
RJ udaipur|City of Lakes; City Palace; Lake Pichola|maize|zinc (Hindustan Zinc), marble, tourism
SK gangtok|State capital; MG Marg; Tsomgo lake and Nathu La|cardamom, ginger|tourism, pharma
SK gyalshing|Pelling; Pemayangtse and Tashiding monasteries; Khecheopalri lake|cardamom, maize|tourism
SK mangan|Lachung and Yumthang valley; Gurudongmar lake|cardamom|tourism, hydro
SK namchi|Samdruptse statue and Char Dham; Temi tea garden|cardamom, tea|tea, tourism
SK pakyong|Sikkim's greenfield airport; Rumtek monastery nearby|ginger, cardamom|aviation
SK soreng|Barsey rhododendron sanctuary|cardamom, maize|horticulture
TG adilabad|Kuntala waterfall; Gond Nagoba jatara; cotton|cotton, soybean|ginning
TG bhadradri-kothagudem|Bhadrachalam Sri Rama temple; Singareni coal|paddy, cotton|coal, power, paper
TG hanumakonda|Thousand Pillar Temple; NIT Warangal|paddy, cotton|education
TG hyderabad|Charminar; Golconda fort; Hyderabadi biryani and pearls||IT, pharma, services
TG jagtial|Dharmapuri Narasimha temple; Jagtial fort|paddy, turmeric|agriculture
TG jangaon|Palakurthi temple; Bammera, Pothana's birthplace|paddy, cotton|agriculture
TG jayashankar-bhupalapally|Kaleshwaram temple and lift-irrigation project|paddy|coal, hydro
TG jogulamba-gadwal|Jogulamba Shaktipeeth at Alampur; Gadwal saris (GI)|paddy, cotton|handloom
TG kamareddy|Pocharam sanctuary|paddy, maize|agriculture
TG karimnagar|Silver filigree (GI); Lower Manair dam|paddy, cotton|granite
TG khammam|Khammam fort; chilli market|chilli, cotton|granite
TG kumuram-bheem-asifabad|Kawal tiger reserve corridor; Gond heritage of Kumuram Bheem|cotton|paper (Sirpur Kagaznagar)
TG mahabubabad|Bayyaram iron ore hills|paddy, cotton|agriculture
TG mahabubnagar|Pillalamarri banyan; Koilkonda fort|paddy, cotton|pharma, agriculture
TG mancherial|Singareni coal belt; Godavari at Chennur|paddy, cotton|coal, power, cement
TG medak|Medak Cathedral, among Asia's largest; Medak fort|paddy|agriculture
TG medchal-malkajgiri|Hyderabad's northern suburbs; Genome Valley at Shamirpet|vegetables|pharma, biotech, IT
TG mulugu|Ramappa temple (UNESCO); Medaram Sammakka-Saralamma jatara|paddy|tourism
TG nagarkurnool|Amrabad tiger reserve; Srisailam's northern bank|paddy, groundnut|forest produce
TG nalgonda|Nagarjuna Sagar dam; Nalgonda's Pachala Someswara temple|paddy, cotton|cement
TG narayanpet|Narayanpet cotton and silk saris (GI)|paddy, groundnut|handloom
TG nirmal|Nirmal toys and paintings (GI); Kawal tiger reserve|cotton, paddy|handicrafts
TG nizamabad|Turmeric market; Sriram Sagar (Pochampad) dam|turmeric, paddy|sugar
TG peddapalli|Ramagundam NTPC super thermal plant|paddy|power, fertilisers, coal
TG rajanna-sircilla|Vemulawada Raja Rajeshwara temple; Sircilla power-loom town|paddy|textiles
TG ranga-reddy|Rajiv Gandhi International Airport; HITEC City fringe and Financial District|vegetables|IT, aviation, pharma
TG sangareddy|Patancheru-Pashamylaram pharma belt; IIT Hyderabad|paddy|pharma, chemicals
TG siddipet|Komuravelli Mallanna temple|paddy, cotton|agriculture
TG suryapet|Phanigiri Buddhist site; Suryapet cement belt|paddy|cement
TG vikarabad|Ananthagiri hills; source of the Musi|paddy, cotton|agriculture
TG wanaparthy|Wanaparthy palace|paddy, groundnut|agriculture
TG warangal|Kakatiya capital: Warangal fort and Kakatiya Kala Thoranam|paddy, chilli, cotton|textiles (Kakatiya Mega Textile Park)
TG yadadri-bhuvanagiri|Yadagirigutta Narasimha temple; Pochampally ikat (GI) and Bhongir fort|paddy|handloom
TN ariyalur|Gangaikonda Cholapuram (UNESCO); limestone and fossils|cashew, paddy|cement
TN chengalpattu|Mamallapuram shore temple and rathas (UNESCO); Vedanthangal bird sanctuary|paddy|automobiles, IT
TN chennai|Gateway of the South: Marina beach, Kapaleeshwarar temple, Fort St George||automobiles, IT, port, film
TN coimbatore|Manchester of South India: textiles and pumps; Isha Adiyogi|coconut, cotton|textiles, pumps, engineering
TN cuddalore|Neyveli lignite mines; Pichavaram mangroves; Chidambaram Nataraja temple|paddy, cashew|lignite power, chemicals
TN dharmapuri|Hogenakkal falls on the Kaveri|ragi, mango|granite
TN dindigul|Dindigul lock (GI) and biryani; Kodaikanal hill station; Palani temple|grapes, vegetables|locks, tanning
TN erode|Turmeric city; Bhavanisagar dam|turmeric, sugarcane|textiles, turmeric
TN kallakurichi|Kalvarayan hills|sugarcane, tapioca|sugar
TN kanchipuram|City of a thousand temples; Kanchipuram silk saris (GI)|paddy|silk weaving, automobiles
TN kanniyakumari|Southern tip of mainland India; Vivekananda Rock|coconut, rubber|fishing, tourism
TN karur|Bus-body and home-textile hub|paddy, banana|textiles, bus bodies
TN krishnagiri|Mango capital of Tamil Nadu; Hosur auto hub|mango, ragi|automobiles, electronics
TN madurai|Meenakshi Amman temple; jasmine (Madurai malli, GI); Thirumalai Nayak palace|paddy, jasmine|textiles, tourism
TN mayiladuthurai|Tranquebar (Tharangambadi) Danish fort; Poompuhar|paddy|agriculture
TN nagapattinam|Velankanni basilica; Point Calimere (Kodiakkarai) sanctuary|paddy|fishing
TN namakkal|Egg city of India; lorry-body building|tapioca, maize|poultry, trucking
TN perambalur|Fossil wood park at Sathanur; small maize district|maize, cotton|agriculture
TN pudukkottai|Sittanavasal paintings; Chettinad fringe|paddy, groundnut|granite
TN ramanathapuram|Rameswaram temple; Pamban bridge; Dhanushkodi|chilli, coconut|fishing, salt
TN ranipet|Leather tanneries; BHEL Ranipet|paddy, groundnut|leather, chemicals
TN salem|Steel plant and magnesite; Yercaud hill station; Salem mangoes|mango, tapioca|steel, sago, textiles
TN sivagangai|Chettinad mansions and cuisine (Karaikudi)|paddy|tourism
TN tenkasi|Courtallam waterfalls|paddy, coconut|agriculture
TN thanjavur|Brihadeeswarar temple (UNESCO); Thanjavur paintings and dolls (GI); rice bowl|paddy|handicrafts
TN the-nilgiris|Ooty and the Nilgiri Mountain Railway (UNESCO); Nilgiri tea; Mudumalai|tea, vegetables|tea, tourism
TN theni|Cardamom hills edge; Cumbum valley grapes|cardamom, grapes, banana|agriculture
TN thiruvallur|Pulicat lake; Ennore port and power|paddy|automobiles, power
TN thiruvarur|Thyagaraja temple and car festival; delta paddy|paddy|agriculture
TN thoothukudi|Pearl city; V.O. Chidambaranar port; Tiruchendur temple; Kovilpatti kadalai mittai (GI)|chilli, banana|salt, port, power
TN tiruchirappalli|Rock Fort; Srirangam temple; BHEL|paddy, banana|engineering, ordnance
TN tirunelveli|Nellaiappar temple; Tirunelveli halwa|paddy, banana|wind energy
TN tirupattur|Yelagiri hills; Vaniyambadi and Ambur leather and biryani|paddy|leather
TN tiruppur|Knitwear capital of India|cotton, coconut|knitwear exports
TN tiruvannamalai|Arunachaleswarar temple and Karthigai Deepam; Ramana ashram|paddy, groundnut|agriculture
TN vellore|Vellore fort; Christian Medical College; golden temple of Sripuram|paddy|healthcare, leather
TN viluppuram|Gingee fort; Auroville's Tamil Nadu side|paddy, sugarcane|sugar
TN virudhunagar|Sivakasi fireworks, matches and printing|chilli, cotton|fireworks, printing
TR dhalai|Ambassa; Longtharai hills|paddy, rubber|rubber
TR gomati|Tripura Sundari temple at Udaipur, a Shaktipeeth|paddy, rubber|rubber
TR khowai|Baramura hills|paddy, rubber|natural gas
TR north-tripura|Jampui hills oranges; Dharmanagar|tea, oranges|tea
TR sipahijala|Neermahal lake palace; Sepahijala wildlife sanctuary|paddy, rubber|rubber
TR south-tripura|Pilak archaeological site|paddy, rubber|rubber
TR unakoti|Unakoti rock-cut carvings; Kailashahar|paddy, tea|tea
TR west-tripura|Agartala; Ujjayanta Palace|paddy, pineapple (Queen, GI)|natural gas, rubber
UP agra|Taj Mahal, Agra Fort and Fatehpur Sikri (UNESCO); petha sweets|potato, wheat|leather footwear, tourism
UP aligarh|Aligarh Muslim University; lock-making capital|wheat, potato|locks, hardware
UP ambedkar-nagar|Kichhauchha dargah; Tanda handloom|paddy, wheat|power (Tanda), handloom
UP amethi|Jagdishpur industrial area; Gauriganj|paddy, wheat|industry
UP amroha|Dholak drum-making; mango orchards|mango, sugarcane|musical instruments
UP auraiya|Dibiyapur gas power and GAIL Pata petrochemicals|wheat, potato|petrochemicals
UP ayodhya|Ram Janmabhoomi temple; Saryu ghats|paddy, sugarcane|pilgrimage
UP azamgarh|Nizamabad black pottery (GI); Mubarakpur silk|paddy, sugarcane|handloom, pottery
UP badaun|Shrine town of Sufi saints; Ganga plains|wheat, maize|agriculture
UP baghpat|Wrestling and jaggery belt|sugarcane|sugar
UP bahraich|Katarniaghat sanctuary (gharial, dolphin); Syed Salar Masud dargah|paddy, wheat|agriculture
UP ballia|Land of rebels (1857 and 1942); Ganga-Ghaghara doab|paddy, wheat|agriculture
UP balrampur|Devi Patan Shaktipeeth; Sohelwa sanctuary|paddy, sugarcane|sugar
UP banda|Kalinjar fort; Shajar stone (GI)|wheat, pulses|stone
UP barabanki|Dewa Sharif; Parijat tree of Kintoor|menthol mint, paddy|mentha oil
UP bareilly|Zari-zardozi and bamboo furniture; Dargah Ala Hazrat|wheat, paddy|furniture, sugar
UP basti|Sant Kabir's region of the Saryupar|paddy, sugarcane|sugar
UP bijnor|Kanya Mandi and Vidur kuti; Amangarh tiger reserve buffer|sugarcane|sugar
UP bulandshahr|Khurja pottery (GI)|wheat, sugarcane|ceramics
UP chandauli|Rice bowl of eastern UP; black rice (GI)|paddy|rice mills
UP chitrakoot|Ram's exile land on the Mandakini|wheat, pulses|pilgrimage
UP deoria|Sugar belt of eastern UP|sugarcane, paddy|sugar
UP etah|Patna Bird Sanctuary (Jalesar)|wheat, maize|brass bells (Jalesar, GI)
UP etawah|Lion safari; Chambal gharial sanctuary|wheat, mustard|textiles
UP farrukhabad|Hand block prints; potatoes|potato|textile printing
UP fatehpur|Bawani Imli, the tamarind memorial to 52 rebels of 1858|paddy, wheat|agriculture
UP firozabad|Glass bangle city of India|wheat, potato|glassware
UP gautam-buddha-nagar|Noida and Greater Noida; Noida International Airport at Jewar||electronics, IT, mobile phones
UP ghaziabad|Gateway to UP from Delhi; industrial hub|wheat|engineering, steel
UP ghazipur|Opium factory (government, licensed); tomb of Lord Cornwallis|paddy, wheat|alkaloids
UP gonda|Paddy and sugarcane of the Ghaghara plain|paddy, sugarcane|sugar
UP gorakhpur|Gorakhnath temple; Gita Press; terracotta (GI)|paddy, sugarcane|publishing, fertiliser
UP hamirpur|Bundelkhand confluence of the Betwa and Yamuna|wheat, pulses|agriculture
UP hapur|Hapur papad and grain market|wheat, sugarcane|steel pipes
UP hardoi|Large grain district of Awadh|wheat, paddy|agriculture
UP hathras|Asafoetida (hing) processing (GI)|potato, wheat|hing, ghee
UP jalaun|Kalpi paper and Ved Vyasa's birthplace tradition|wheat, pulses|handmade paper
UP jaunpur|Atala Masjid and Sharqi architecture; Jaunpur imarti|paddy, wheat|agriculture
UP jhansi|Rani Lakshmibai's fort|wheat, peas|rail workshop
UP kannauj|Perfume capital of India (attar, GI)|potato, maize|perfumery
UP kanpur-dehat|Kanpur's rural hinterland|wheat, paddy|industry
UP kanpur-nagar|Leather city; IIT Kanpur; Bhitargaon brick temple, among India's oldest|wheat|leather, textiles, defence
UP kasganj|Soron, Tulsidas tradition|wheat, potato|agriculture
UP kaushambi|Ancient Kaushambi of the Buddha's time|paddy, wheat|agriculture
UP kushinagar|Mahaparinirvana temple where the Buddha died|sugarcane, paddy|sugar, tourism
UP lakhimpur-kheri|Dudhwa tiger reserve|sugarcane|sugar
UP lalitpur|Deogarh Dashavatara temple|wheat, pulses|rock phosphate
UP lucknow|Bara Imambara; chikankari embroidery (GI); Awadhi cuisine|mango (Dasheri)|services, IT, chikankari
UP maharajganj|Sohagi Barwa sanctuary on the Nepal border|paddy, sugarcane|border trade
UP mahoba|Chandela-era lakes and the Alha-Udal ballads|wheat, pulses|granite
UP mainpuri|Wood inlay (tarkashi)|potato, wheat|handicrafts
UP mathura|Krishna Janmabhoomi; Vrindavan and Govardhan; Mathura refinery|wheat, mustard|oil refining, pilgrimage
UP mau|Mau saris and power looms|paddy, sugarcane|handloom
UP meerut|Sports goods and scissors capital; 1857 uprising began here|sugarcane, wheat|sports goods, scissors
UP mirzapur|Vindhyachal temple; Mirzapur carpets and brassware (GI)|paddy, wheat|carpets, cement
UP moradabad|Brass City (GI): metal handicraft exports|wheat, sugarcane|brassware
UP muzaffarnagar|Jaggery market, among the largest in Asia|sugarcane|sugar, jaggery, paper
UP pilibhit|Pilibhit tiger reserve; flute-making|paddy, sugarcane|bamboo flutes
UP pratapgarh|Amla (Indian gooseberry) capital of India|amla, paddy|agro-processing
UP prayagraj|Triveni Sangam and Kumbh Mela; Allahabad High Court|paddy, wheat|services, pilgrimage
UP raebareli|Modern Coach Factory; AIIMS Raebareli|paddy, wheat|rail coaches
UP rampur|Raza Library; Rampuri knives|paddy, mint|distillery, sugar
UP saharanpur|Wood carving capital (GI); Deoband seminary|sugarcane, mango|woodcraft, paper
UP sambhal|Horn and bone handicrafts|wheat, mint|handicrafts, mentha oil
UP sant-kabir-nagar|Maghar, where Kabir died|paddy|agriculture
UP sant-ravidas-nagar|Bhadohi, carpet city of India (GI)|paddy|hand-knotted carpets
UP shahjahanpur|Ordnance Clothing Factory; Kakori martyrs' land|wheat, sugarcane|ordnance, sugar
UP shamli|Sugar and jaggery belt|sugarcane|sugar
UP shravasti|Jetavana monastery where the Buddha spent many monsoons|paddy|tourism
UP siddharthnagar|Kalanamak rice (GI); Piprahwa Buddhist relics|paddy (kalanamak)|agriculture
UP sitapur|Naimisharanya tirtha|wheat, sugarcane|plywood, sugar
UP sonbhadra|Energy capital of UP: Singrauli coalfield power stations; Salkhan fossil park|paddy|power, cement, aluminium
UP sultanpur|Gomti valley; Bijethua Mahaviran|paddy, wheat|agriculture
UP unnao|Leather and tanneries near Kanpur|wheat, paddy|leather
UP varanasi|Kashi Vishwanath temple and the ghats; Banarasi silk (GI); Sarnath|paddy, wheat|silk weaving, tourism
UT almora|Kumaoni heritage; Jageshwar temples; Kasar Devi|millets, potato|tourism
UT bageshwar|Baijnath temples; gateway to the Pindari glacier|potato, millets|tourism
UT chamoli|Badrinath temple; Valley of Flowers (UNESCO); Hemkund Sahib; Auli|potato, rajma|tourism, hydro
UT champawat|Lohaghat; Purnagiri temple|millets|horticulture
UT dehradun|Forest Research Institute; Mussoorie; Doon School|basmati (Dehradun), litchi|education, IT
UT haridwar|Har Ki Pauri and the Kumbh; SIDCUL industrial estate|sugarcane, wheat|pharma, FMCG
UT nainital|Naini Lake; Jim Corbett National Park (part)|potato, fruits|tourism
UT pauri-garhwal|Lansdowne cantonment; Corbett (part)|millets|tourism
UT pithoragarh|Munsiyari; Kailash-Mansarovar route via Lipulekh|millets, potato|tourism
UT rudraprayag|Kedarnath jyotirlinga; Tungnath|potato, millets|tourism
UT tehri-garhwal|Tehri dam, India's tallest|millets, rice|hydro, tourism
UT udham-singh-nagar|Pantnagar agricultural university and industrial belt|paddy, sugarcane|automobiles, FMCG
UT uttarkashi|Gangotri and Yamunotri shrines; Nehru Institute of Mountaineering|apples, rajma|tourism
WB alipurduar|Buxa tiger reserve; Jaldapara rhinos|tea|tea, tourism
WB bankura|Bankura terracotta horses; Bishnupur temples and Baluchari saris (GI)|paddy|handicrafts
WB birbhum|Santiniketan (UNESCO); Tarapith|paddy|stone, handicrafts
WB cooch-behar|Cooch Behar Palace; Madan Mohan temple|jute, tobacco|agriculture
WB dakshin-dinajpur|Balurghat; Bangarh ruins|paddy, jute|agriculture
WB darjeeling|Darjeeling tea (GI); Darjeeling Himalayan Railway (UNESCO); Kanchenjunga views|tea|tea, tourism
WB hooghly|Chandannagar's French heritage; Bandel church; jute mills|paddy, potato|jute, engineering
WB howrah|Howrah Bridge and station; foundries|paddy|engineering, foundries
WB jalpaiguri|Gorumara National Park; Dooars tea|tea, jute|tea
WB jhargram|Jhargram palace; sal forests and Lodha-Santal villages|paddy|forest produce
WB kalimpong|Orchid nurseries; Deolo hill; Neora Valley National Park|ginger, cardamom|horticulture
WB kolkata|City of Joy: Victoria Memorial, Howrah Bridge views, College Street||services, trade, port
WB malda|Malda mangoes (Fazli, Himsagar); Gaur and Pandua ruins|mango, jute|silk
WB murshidabad|Hazarduari palace; Nawabi capital; Murshidabad silk|paddy, jute|silk, bidi
WB nadia|Mayapur ISKCON; Nabadwip; Shantipur handloom (GI)|jute, paddy|handloom
WB north-24-parganas|Bangaon border trade; Kolkata's northern suburbs|paddy, jute|engineering, jute
WB paschim-bardhaman|Asansol-Durgapur coal and steel belt; Raniganj coalfield|paddy|coal, steel
WB paschim-medinipur|Kharagpur IIT and rail junction; Pingla patachitra|paddy|rail, education
WB purba-bardhaman|Rice bowl of Bengal; Bardhaman sitabhog and mihidana (GI)|paddy, potato|rice mills
WB purba-medinipur|Digha beaches; Haldia port and refinery|paddy, betel leaf|port, oil refining
WB purulia|Chhau dance (UNESCO ICH) and masks; Ayodhya hills|paddy|lac, handicrafts
WB south-24-parganas|Sundarbans mangroves (UNESCO) and Bengal tigers; Gangasagar mela|paddy|fishing, aquaculture
WB uttar-dinajpur|Raiganj bird sanctuary (Kulik)|jute, paddy|agriculture
"""
