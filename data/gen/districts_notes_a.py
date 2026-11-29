# Curated district notes, part A (AN..KL). Format: "<STATE> <slug>|note; note|crop, crop|industry, industry"
# Original wording; "famous for" items from general knowledge. Crops/industries are representative, not exhaustive.
RAW = """
AN nicobar|Car Nicobar and the Nicobar islands; tribal reserves of the Nicobarese and Shompen; Great Nicobar's Indira Point, India's southernmost tip|coconut, arecanut|fishing, copra
AN north-and-middle-andaman|Baratang limestone caves and mud volcanoes; Saddle Peak, the islands' highest point|rice, coconut|fishing, timber
AN south-andaman|Cellular Jail at Sri Vijaya Puram; Havelock (Swaraj Dweep) and Neil beaches|coconut, arecanut|tourism, fishing, shipping
AP alluri-sitharama-raju|Araku Valley coffee and hill tribes; Borra Caves; Lambasingi's winter frost|coffee, pepper, millets|coffee, tourism
AP anakapalli|Anakapalli jaggery market, one of India's largest; Etikoppaka lacquer toys (GI)|sugarcane, paddy|pharma, steel, jaggery
AP anantapuramu|Heart of India's groundnut belt; Tadipatri's carved Chintala Venkataramana temple|groundnut, horticulture|granite, cement
AP annamayya|Rayachoti and Madanapalle tomato market; Horsley Hills retreat|tomato, mango, groundnut|agro-processing
AP bapatla|Suryalanka beach; coastal paddy and shrimp ponds|paddy, chilli, cotton|aquaculture
AP chittoor|Mango pulp hub (Totapuri); Kanipakam Vinayaka temple|mango, groundnut, sugarcane|food processing, dairy
AP dr-b-r-ambedkar-konaseema|Lush coconut groves of the Godavari delta; Amalapuram and backwater villages|coconut, paddy|aquaculture, coir
AP east-godavari|Rajamahendravaram on the Godavari; Pushkaram ghats; paper and rice mills|paddy, sugarcane, coconut|paper, agro-processing
AP eluru|Kolleru Lake bird sanctuary; Eluru carpets|paddy, oil palm|aquaculture, carpets
AP guntur|Guntur chilli, Asia's biggest chilli yard; Amaravati capital region|chilli, cotton, tobacco|spices, textiles
AP kakinada|Kakinada port and KG-basin gas; Kakinada kaja sweet|paddy, coconut|fertilisers, port, oil and gas
AP krishna|Machilipatnam port and Pedana Kalamkari (GI); Krishna delta paddy|paddy, sugarcane|aquaculture, handicrafts
AP kurnool|Konda Reddy fort; Orvakal rock garden; Tungabhadra pushkar ghats|groundnut, cotton, onion|cement, stone
AP markapuram|Markapur slate quarries; western Prakasam drylands|chickpea, tobacco|slate, granite
AP ntr|Vijayawada on the Krishna; Kanaka Durga temple; Kondapalli toys (GI)|paddy, mango|trade, transport, auto parts
AP nandyal|Srisailam Mallikarjuna jyotirlinga; Belum Caves; Nallamala forest tiger reserve|paddy, cotton|cement, tourism
AP palnadu|Nagarjuna Sagar dam; Kotappakonda temple|chilli, cotton|cement, granite
AP parvathipuram-manyam|Tribal Manyam hills; Thotapalli project|paddy, millets|forest produce
AP polavaram|Named after the Polavaram project on the Godavari; Papikondalu gorge|paddy, millets|forest produce, tourism
AP prakasam|Ongole cattle breed; granite quarries of Chimakurthi|tobacco, chilli|granite, aquaculture
AP sri-potti-sriramulu-nellore|Nellore's fine rice; Krishnapatnam port; Udayagiri fort|paddy, lemon|port, power, aquaculture
AP sri-sathya-sai|Puttaparthi ashram; Lepakshi's hanging-pillar temple; Penukonda fort|groundnut, silk cocoons|automobiles (Kia), Dharmavaram silk (GI)
AP srikakulam|Arasavalli Sun temple; Srikakulamu cashew and coastline|paddy, cashew|fishing, cashew processing
AP tirupati|Tirumala Venkateswara temple, among the world's most visited shrines; Sriharikota (SHAR) spaceport|paddy, mango|electronics, pilgrimage
AP visakhapatnam|Port city and Eastern Naval Command; RK Beach; Vizag steel plant|paddy|steel, port, pharma, IT
AP vizianagaram|Vizianagaram fort and Gajapati heritage; Bobbili veena (GI)|paddy, sugarcane|ferro-alloys, jute
AP west-godavari|Bhimavaram aquaculture capital; Dwaraka Tirumala temple|paddy, coconut, oil palm|aquaculture, rice mills
AP ysr-kadapa|Gandikota canyon; barytes and limestone reserves|groundnut, turmeric|cement, barytes mining
AR anjaw|India's easternmost district; Dong valley sees India's first sunrise|cardamom, millets|horticulture
AR itanagar-capital-complex|Itanagar, state capital, and Naharlagun; Ita Fort brick ramparts|paddy, ginger|administration, trade
AR bichom|West Kameng foothills along the Bichom river|maize, millets|forest produce
AR changlang|Namdapha National Park and tiger reserve; Stilwell Road|tea, oranges|coal, tea
AR dibang-valley|Least populated district of India; Mishmi takin and snow peaks|millets, maize|hydro (Dibang project)
AR east-kameng|Seppa; Pakke-side forests and Kameng river rafting|paddy, oranges|forest produce
AR east-siang|Pasighat, Arunachal's oldest town; Siang river gateway|paddy, oranges|agro-horticulture
AR kamle|Kamle valley and Raga; Apatani-Nyishi uplands|paddy, millets|forest produce
AR keyi-panyor|Yachuli and the Panyor river valley|paddy, millets|horticulture
AR kra-daadi|Remote Nyishi highlands around Jamin|millets, maize|forest produce
AR kurung-kumey|Koloriang; deep forested Nyishi country|millets, maize|forest produce
AR lepa-rada|Basar and the Galo heritage; Basar Confluence festival|paddy, oranges|horticulture
AR lohit|Parshuram Kund pilgrimage; Tezu on the Lohit|oranges, paddy|horticulture
AR longding|Wancho wood carvings and hill villages|paddy, millets|handicrafts
AR lower-dibang-valley|Roing; Mayudia pass and Mehao lake|oranges, paddy|horticulture
AR lower-siang|Likabali and Malinithan temple ruins|paddy|forest produce
AR lower-subansiri|Ziro valley's Apatani rice fields (UNESCO tentative list); Ziro music festival|paddy, millets|tourism
AR namsai|Golden Pagoda (Kongmu Kham); Tai Khamti Buddhist culture|tea, paddy|tea
AR pakke-kessang|Pakke tiger reserve and hornbill festival|paddy|eco-tourism
AR papum-pare|Yupia, district HQ; Itanagar wildlife sanctuary; Pare hydro project|paddy, ginger|hydro, agriculture
AR shi-yomi|Mechuka valley on the Siyom river|millets, maize|tourism
AR siang|Pangin at the Siang-Siyom confluence|paddy, oranges|horticulture
AR tawang|Tawang Monastery, India's largest; Sela Pass|maize, barley|tourism
AR tirap|Khonsa; Nocte villages and tea gardens|tea, paddy|tea
AR upper-siang|Yingkiong; where the Siang enters India; Mouling National Park|millets, oranges|horticulture
AR upper-subansiri|Daporijo on the Subansiri; Tagin highlands|paddy, millets|forest produce
AR west-kameng|Bomdila monastery; Dirang valley and Sangti; Eaglenest sanctuary|kiwi, apples, maize|tourism
AR west-siang|Aalo (Along); Galo villages along the Siyom|paddy, oranges|horticulture
AS bajali|Pathsala's mobile theatre (bhramyaman) tradition|paddy, mustard|theatre, agriculture
AS baksa|Manas National Park southern edges; Bodoland|paddy, mustard|tea
AS barpeta|Barpeta Satra of Madhavdeva; fireworks and bell-metal crafts|paddy, jute|bell-metal, fishing
AS biswanath|Biswanath Ghat temples on the Brahmaputra; tea estates|tea, paddy|tea
AS bongaigaon|Bongaigaon petrochemical refinery|paddy, jute|oil refining
AS cachar|Silchar, Barak Valley's hub; tea gardens|tea, paddy|tea, paper
AS charaideo|Ahom royal moidams, a UNESCO World Heritage Site (2024)|tea, paddy|tea
AS chirang|Kajalgaon; Bodoland forests near Bhutan|paddy|forest produce
AS darrang|Mangaldai; Orang National Park|paddy, jute|agriculture
AS dhemaji|Flood-prone Brahmaputra north bank; Mising villages|paddy, mustard|fishing
AS dhubri|Gurudwara Sri Guru Tegh Bahadur Sahib; Brahmaputra entry point to Bangladesh|jute, paddy|river trade
AS dibrugarh|Tea capital of India; Bogibeel road-rail bridge|tea|tea, oil (Duliajan nearby)
AS dima-hasao|Haflong, Assam's only hill station; Umrangso hot springs|ginger, oranges|cement, hydro
AS goalpara|Sri Surya Pahar rock-cut ruins|paddy, areca|agriculture
AS golaghat|Kaziranga National Park (UNESCO) shared with Nagaon; Numaligarh refinery|tea, paddy|oil refining, tea
AS hailakandi|Barak valley tea and rubber|tea, paddy|paper (Panchgram)
AS hojai|Agarwood (agar) and attar trade|paddy|agarwood oil
AS jorhat|Tocklai Tea Research Institute; gateway to Majuli|tea|tea
AS kamrup|Hajo pilgrimage; Sualkuchi silk weaving village|paddy, areca|silk (muga, pat)
AS kamrup-metropolitan|Guwahati, gateway to the North-East; Kamakhya temple|vegetables|trade, refining, services
AS karbi-anglong|Diphu; Karbi hills; Kaziranga's southern corridor|ginger, turmeric|ginger processing
AS kokrajhar|Bodoland Territorial Region capital; Chakrashila sanctuary (golden langur)|paddy|forest produce
AS lakhimpur|North Lakhimpur; Subansiri Lower hydro project on its northern edge|paddy, tea|tea, hydro
AS majuli|World's largest inhabited river island; Vaishnavite satras and mask-making|paddy|handicrafts, tourism
AS morigaon|Pobitora sanctuary, densest one-horned rhino population; Jagiroad dry-fish market|paddy, jute|fishing, paper
AS nagaon|Bordowa, birthplace of Srimanta Sankardev; Kaziranga (part)|paddy, jute|agro-trade
AS nalbari|Billeswar temple; bell-metal and pottery|paddy|bell-metal
AS sivasagar|Ahom capital: Rang Ghar, Talatal Ghar, Sivadol|tea, paddy|oil (ONGC), tea
AS sonitpur|Tezpur's Agnigarh; Nameri National Park|tea, paddy|tea
AS south-salmara-mankachar|Riverine char lands on the Bangladesh border|jute, paddy|fishing
AS sribhumi|Renamed from Karimganj (2024); Barak valley trade with Bangladesh|tea, paddy|border trade
AS tamulpur|Bodoland foothills along the Bhutan border|paddy|agriculture
AS tinsukia|Digboi, Asia's oldest working oil refinery; Dibru-Saikhowa National Park|tea|oil, coal, tea
AS udalguri|Bhairabkunda on the Bhutan border|paddy, tea|tea
AS west-karbi-anglong|Hamren; hill forests of the Karbi plateau|ginger, maize|forest produce
BR araria|Phulkaha border trade with Nepal; birthplace of Phanishwar Nath Renu|jute, maize|agriculture
BR arwal|Small Sone-belt farm district|paddy, wheat|agriculture
BR aurangabad|Deo Sun temple and Chhath fair; NTPC Nabinagar|paddy, wheat|power
BR banka|Mandar hill; Tussar silk weaving|paddy, maize|silk
BR begusarai|Barauni refinery and fertiliser complex; Kanwar Lake birds|maize, wheat|oil refining, fertiliser
BR bhagalpur|Silk City (Bhagalpuri tussar, GI); Vikramshila ruins; Zardalu mango (GI)|paddy, mango|silk weaving
BR bhojpur|Ara; Jagdishpur of Babu Kunwar Singh (1857)|paddy, wheat|agriculture
BR buxar|Battle of Buxar (1764); Vishwamitra's ashram tradition|paddy, wheat|power (Chausa)
BR darbhanga|Mithila culture and Darbhanga Raj; makhana (fox nut) hub|makhana, paddy|fishing, makhana
BR east-champaran|Motihari, Gandhi's 1917 satyagraha; Kesariya stupa|sugarcane, paddy|sugar
BR gaya|Bodh Gaya Mahabodhi temple (UNESCO); Vishnupad temple and pind-daan|paddy, wheat|pilgrimage, tourism
BR gopalganj|Thawe Bhawani temple; sugar mills|sugarcane, paddy|sugar
BR jamui|Simultala hill retreat; Lachhuar Jain shrine; Sono gold prospects|paddy, maize|mining
BR jehanabad|Barabar caves, India's oldest rock-cut caves (Mauryan)|paddy, wheat|agriculture
BR kaimur|Kaimur hills; Mundeshwari temple, among India's oldest|paddy, wheat|stone
BR katihar|Railway junction; makhana and jute|maize, jute, makhana|jute
BR khagaria|Land of seven rivers; maize belt|maize, banana|agriculture
BR kishanganj|Bihar's only tea gardens; Chicken's Neck approach|tea, jute, pineapple|tea
BR lakhisarai|Ashokdham temple; Buddhist site of Lal Pahari|paddy, pulses|agriculture
BR madhepura|Electric locomotive factory (Alstom); Kosi plains|maize, paddy|rail engineering
BR madhubani|Madhubani (Mithila) painting (GI)|makhana, paddy|handicrafts
BR munger|Munger fort; Bihar School of Yoga; ITC cigarettes; gun-making tradition|wheat, pulses|tobacco, rail workshop (Jamalpur)
BR muzaffarpur|Shahi litchi (GI), India's litchi capital|litchi, sugarcane|food processing
BR nalanda|Nalanda Mahavihara ruins (UNESCO); Rajgir hot springs|paddy, potato|tourism
BR nawada|Kakolat waterfall; Ashokan relics|paddy, wheat|agriculture
BR patna|Ancient Pataliputra; Takht Sri Patna Sahib; Golghar|paddy, wheat, vegetables|services, trade
BR purnia|Maize capital of Bihar; Purnia airport|maize, jute, banana|agro-trade
BR rohtas|Rohtasgarh fort; Sasaram's Sher Shah Suri tomb|paddy, wheat|cement, stone
BR saharsa|Kosi region; Matsyagandha lake|maize, paddy|fishing
BR samastipur|Pusa agricultural university (RPCAU)|maize, tobacco|agriculture
BR saran|Sonepur cattle fair at the Gandak-Ganga confluence; Chhapra|paddy, wheat|rail wheel plant
BR sheikhpura|Stone hills of Sheikhpura|paddy, pulses|stone
BR sheohar|Bihar's smallest district by area|paddy, sugarcane|agriculture
BR sitamarhi|Traditional birthplace of Sita (Punaura Dham)|paddy, sugarcane|agriculture
BR siwan|Birthplace of Dr Rajendra Prasad (Ziradei)|paddy, wheat|remittances, sugar
BR supaul|Birpur, beside the Kosi barrage; Kosi floodplains|maize, paddy|agriculture
BR vaishali|Ancient republic of Vaishali; Ashokan lion pillar at Kolhua|banana, litchi|food processing
BR west-champaran|Valmiki tiger reserve; Bettiah|sugarcane, paddy|sugar
CH chandigarh|Le Corbusier's planned city (Capitol Complex, UNESCO); Rock Garden; Sukhna Lake||services, administration
CT balod|Tandula reservoir; Dalli-Rajhara iron ore mines that feed Bhilai|paddy|iron ore mining
CT baloda-bazar|Cement belt (Ultratech, Ambuja); Giraudpuri Dham of Guru Ghasidas|paddy|cement
CT balrampur|Tatapani hot springs; Sarguja hills|paddy, maize|bauxite, forest produce
CT bastar|Jagdalpur; Chitrakote falls, India's widest; Bastar Dussehra; dhokra metal craft|paddy, millets|NMDC steel, handicrafts
CT bemetara|Seonath plains grain belt|paddy, soybean|agriculture
CT bijapur|Indravati tiger reserve; dense Bastar forests|paddy, millets|forest produce
CT bilaspur|High Court of Chhattisgarh; Achanakmar tiger reserve|paddy|coal (SECL HQ), power
CT dantewada|Danteshwari temple; Bailadila iron ore (NMDC)|paddy, millets|iron ore mining
CT dhamtari|Gangrel dam on the Mahanadi|paddy|rice mills
CT durg|Bhilai Steel Plant, India's flagship rail maker|paddy|steel
CT gariaband|Udanti-Sitanadi tiger reserve; Rajim's Rajiv Lochan temple nearby|paddy|forest produce
CT gaurela-pendra-marwahi|Amarkantak's foothills; Marwahi forests|paddy, maize|forest produce
CT janjgir-champa|Kosa silk of Champa; power plants|paddy|power, silk
CT jashpur|Tea gardens and Kailash caves; Oraon heritage|paddy, tea|forest produce
CT kabirdham|Bhoramdeo temple, the 'Khajuraho of Chhattisgarh'|paddy, sugarcane|sugar
CT khairagarh-chhuikhadan-gandai|Indira Kala Sangeet University, Asia's first music and arts university|paddy|education
CT kondagaon|Bell-metal dhokra and wrought-iron crafts|paddy, maize|handicrafts
CT korba|Power capital: coalfields and thermal plants; BALCO aluminium|paddy|coal, power, aluminium
CT koriya|Guru Ghasidas (tiger reserve) National Park|paddy|coal
CT mahasamund|Sirpur's Lakshmana brick temple and Buddhist viharas|paddy|agriculture
CT manendragarh-chirimiri-bharatpur|Chirimiri coal hills|paddy|coal
CT mohla-manpur-ambagarh-chowki|Forested Maharashtra border region|paddy|forest produce
CT mungeli|Agar river plains|paddy, pulses|agriculture
CT narayanpur|Abujhmarh forests|millets, paddy|forest produce
CT raigarh|Jindal steel and power; Kelo river rock paintings|paddy|steel, power, coal
CT raipur|State capital Nava Raipur; rice and steel trading hub|paddy|steel, trade
CT rajnandgaon|Dongargarh's Bamleshwari hill temple|paddy|textiles
CT sakti|Former princely Sakti; power plants|paddy|power
CT sarangarh-bilaigarh|Gomarda wildlife sanctuary|paddy|agriculture
CT sukma|Southernmost Chhattisgarh forests on the Sabari|millets|forest produce
CT surajpur|Coal and Tamor Pingla sanctuary|paddy, maize|coal
CT surguja|Ambikapur; Mainpat 'mini Tibet' plateau|paddy, maize|bauxite
CT uttar-bastar-kanker|Kanker palace; Gadia hill|paddy|forest produce
DH dadra-and-nagar-haveli|Silvassa industrial hub; Warli tribal culture|paddy|manufacturing, textiles
DH daman|Daman forts and beaches; beer and pharma units||manufacturing, tourism
DH diu|Diu fort and Naida caves; Portuguese heritage||tourism, fishing
DL central-delhi|Daryaganj and the old city's edge; ITO and Delhi Gate||publishing, services
DL central-north-delhi|Civil Lines and Delhi University's North Campus area||education, services
DL east-delhi|Trans-Yamuna; Akshardham temple||services, trade
DL new-delhi|Rashtrapati Bhavan, Parliament, India Gate; Connaught Place||government, services
DL north-delhi|Narela-Bawana industrial areas||manufacturing, wholesale
DL north-east-delhi|Densest district in India (Census 2011)||small industry
DL north-west-delhi|Rohini and outer Delhi villages||services, industry
DL old-delhi|Red Fort and Chandni Chowk; Jama Masjid||wholesale trade, tourism
DL outer-north-delhi|Alipur and the Delhi-Haryana fringe|vegetables|warehousing, industry
DL south-delhi|Qutub Minar (UNESCO); Hauz Khas||services, retail
DL south-east-delhi|Humayun's Tomb (UNESCO); Lotus Temple; Okhla||services, industry
DL south-west-delhi|Indira Gandhi International Airport; Dwarka||aviation, services
DL west-delhi|Rajouri Garden and Tilak Nagar markets||retail, services
GA kushavati|Goa's third district (2025); Quepem, Canacona and Sanguem hinterland; Netravali forests|cashew, paddy|mining, tourism
GA north-goa|Calangute-Baga beaches; Panaji; Old Goa churches (UNESCO)|cashew, coconut|tourism, mining, pharma
GA south-goa|Colva and Palolem beaches; Margao; Mormugao port|cashew, coconut|tourism, port
GJ ahmedabad|Walled city (UNESCO World Heritage City); Sabarmati Ashram|cotton, wheat|textiles, pharma, chemicals
GJ amreli|Asiatic lions beyond Gir; Pipavav port|cotton, groundnut|port, diamonds
GJ anand|Amul and the White Revolution (Anand pattern dairy)|tobacco, banana|dairy
GJ aravalli|Shamlaji temple; Modasa|cotton, maize|agriculture
GJ banaskantha|Ambaji Shaktipeeth; dairy (Banas Dairy, among Asia's largest)|potato, groundnut|dairy
GJ bharuch|Narmada estuary; Dahej chemical and port complex|cotton|chemicals, port
GJ bhavnagar|Alang ship-breaking yard; Palitana Jain temples on Shatrunjaya hill|cotton, onion|ship-breaking, salt
GJ botad|Salangpur Hanuman temple|cotton|ginning
GJ chhota-udaipur|Rathwa tribal Pithora art|maize, cotton|dolomite
GJ dahod|Tribal east Gujarat; railway workshop|maize|rail workshop
GJ dangs|Saputara hill station; forests of the Dangs|millets, paddy|forest produce
GJ devbhumi-dwarka|Dwarkadhish temple, one of the Char Dham|groundnut|cement, fishing, salt
GJ gandhinagar|State capital; Akshardham; GIFT City|wheat|IT, finance
GJ gir-somnath|Somnath jyotirlinga; Gir lions (part)|mango (Kesar, GI), coconut|fishing, cement
GJ jamnagar|World's largest refinery complex (Reliance); bandhani tie-dye|groundnut|oil refining, brass parts
GJ junagadh|Girnar hill temples; Uparkot fort; Gir National Park|groundnut, mango|agro-processing
GJ kheda|Dakor Ranchhodraiji temple; Kheda satyagraha (1918)|tobacco, paddy|dairy
GJ kutch|Rann of Kutch and Rann Utsav; Dholavira (UNESCO); Mundra and Kandla ports|cotton, dates|ports, salt, power
GJ mahesana|Modhera Sun temple; Dudhsagar dairy|cumin, castor|oil and gas, dairy
GJ mahisagar|Mahi river ravines; Lunawada|maize|agriculture
GJ morbi|Ceramic tiles and wall-clock capital of India|cotton|ceramics
GJ narmada|Statue of Unity (world's tallest statue); Sardar Sarovar dam|banana, cotton|tourism, hydro
GJ navsari|Dandi, end of the Salt March (1930); Parsi heritage|mango, chikoo|diamonds
GJ panchmahals|Champaner-Pavagadh (UNESCO); Halol auto hub|maize|automobiles
GJ patan|Rani-ki-Vav stepwell (UNESCO); Patola silk (GI)|cumin, castor|weaving
GJ porbandar|Birthplace of Mahatma Gandhi (Kirti Mandir)|groundnut|fishing, cement
GJ rajkot|Engineering and auto-parts hub; Gandhi's childhood school|cotton, groundnut|engineering, castings
GJ sabarkantha|Himmatnagar; Polo forest|cotton, potato|ceramics
GJ surat|Diamond City: most of the world's diamonds are cut here; textile and zari hub|sugarcane|diamonds, textiles, petrochemicals
GJ surendranagar|Little Rann wild ass sanctuary; salt pans|cotton|salt, ginning
GJ tapi|Ukai dam; tribal south Gujarat|sugarcane, paddy|power, paper
GJ vadodara|Laxmi Vilas Palace; Champaner road; university town|cotton, tobacco|petrochemicals, engineering
GJ valsad|Alphonso mango orchards; Vapi chemical estate|mango, chikoo|chemicals, paper
GJ vav-tharad|North Gujarat border district created 2025; Nadabet border viewpoint|castor, cumin|agriculture
HP bilaspur|Gobind Sagar lake of the Bhakra dam; AIIMS Bilaspur|maize, wheat|cement, hydro
HP chamba|Chamba rumal embroidery (GI); Khajjiar meadow; Bharmour temples|maize, apples|handicrafts, hydro
HP hamirpur|Highest literacy in Himachal; Deotsidh shrine|maize, wheat|services
HP kangra|Dharamshala/McLeod Ganj, seat of the Dalai Lama; Kangra miniature painting and tea (GI)|tea, paddy|tourism
HP kinnaur|Kinnauri apples and chilgoza pine nuts; Kalpa views of Kinner Kailash|apples, chilgoza|hydro, horticulture
HP kullu|Kullu Dussehra; Manali; Kullu shawls (GI)|apples, plums|tourism, handloom
HP lahaul-and-spiti|Atal Tunnel; Key monastery; cold-desert Spiti|potato, peas|tourism
HP mandi|Chhoti Kashi temples; Rewalsar lake; IIT Mandi|maize, tomato|salt (Guma), hydro
HP shimla|Summer capital of the Raj; Kalka-Shimla railway (UNESCO); apple belt|apples|tourism, horticulture
HP sirmaur|Nahan; Renuka lake; Paonta Sahib gurdwara|ginger, wheat|cement, pharma
HP solan|Mushroom City of India; Baddi pharma hub|mushroom, tomato|pharma, brewing
HP una|Chintpurni temple; Gobind Sagar edges|maize, wheat|bulk drugs
HR ambala|Ambala Cantonment; scientific instruments cluster|wheat, paddy|scientific instruments
HR bhiwani|'Mini Cuba' of Indian boxing|bajra, mustard|textiles
HR charkhi-dadri|Wrestling heartland; Haryana's 22nd district|bajra, mustard|agriculture
HR faridabad|Industrial city of the NCR; Surajkund crafts fair|vegetables|engineering, auto parts
HR fatehabad|Rakhigarhi-Banawali Harappan region|cotton, wheat|agriculture
HR hansi|Haryana's 23rd district (Dec 2025), carved from Hisar||
HR gurugram|Millennium city of corporate towers; Sultanpur bird sanctuary||IT, services, automobiles
HR hisar|Rakhigarhi Harappan site; Haryana agricultural university; Murrah buffalo|cotton, wheat|steel (Jindal), agriculture
HR jhajjar|Ayurvedic heritage; Bhindawas lake|wheat, bajra|power
HR jind|Pandu-Pindara tirtha|cotton, paddy|agriculture
HR kaithal|Ancient Kapisthala|paddy, wheat|rice mills
HR karnal|National Dairy Research Institute; basmati|paddy, wheat|dairy, rice mills
HR kurukshetra|Mahabharata battlefield; Brahma Sarovar; Jyotisar|paddy, wheat|pilgrimage
HR mahendragarh|Narnaul and Madhogarh fort|bajra, mustard|agriculture
HR nuh|Mewat; Firozpur Jhirka hills|wheat, mustard|agriculture
HR palwal|Gateway to Braj on the old Grand Trunk road|wheat|warehousing
HR panchkula|Mansa Devi temple; Morni hills|wheat|services
HR panipat|Three battles of Panipat; textile recycling capital (handloom 'City of Weavers')|wheat, paddy|textiles, refinery
HR rewari|Railway heritage steam loco shed; brassware|bajra, mustard|auto parts
HR rohtak|Maharshi Dayanand University; IIM Rohtak|wheat|auto parts
HR sirsa|Dera and cotton belt bordering Rajasthan|cotton, wheat|ginning
HR sonipat|Rai education city; Delhi-border industry|wheat, paddy|manufacturing
HR yamunanagar|Plywood capital of India; Kapal Mochan|poplar, sugarcane|plywood, paper
JH bokaro|Bokaro Steel City (SAIL)|paddy|steel, coal
JH chatra|Itkhori Buddhist-Jain-Hindu site|paddy, maize|coal
JH deoghar|Baidyanath jyotirlinga; Shravani mela|paddy|pilgrimage
JH dhanbad|Coal capital of India; IIT (ISM) Dhanbad; Jharia coalfield fires|paddy|coal
JH dumka|Santhal Pargana headquarters; Massanjore dam|paddy, maize|forest produce
JH east-singhbhum|Jamshedpur, India's first planned steel city (Tata Steel)|paddy|steel, automobiles
JH garhwa|Bansidhar temple at Nagar Untari|paddy, maize|stone
JH giridih|Parasnath hill (Shikharji), Jainism's holiest site|paddy, maize|coal, mica
JH godda|Rajmahal coalfield; Adani power|paddy|coal, power
JH gumla|Tangi Nath; Anjan Dham, a traditional birthplace of Hanuman|paddy|bauxite
JH hazaribagh|Hazaribagh National Park; Sohrai-Khovar painting (GI)|paddy, vegetables|coal
JH jamtara|Mihijam; Santhal villages|paddy|agriculture
JH khunti|Birsa Munda's birthplace (Ulihatu)|paddy|lac
JH kodarma|Mica capital of the past|paddy|mica, power
JH latehar|Betla National Park (Palamau tiger reserve)|paddy|bauxite, coal
JH lohardaga|Bauxite city of Jharkhand|paddy|bauxite
JH pakur|Black stone chips quarries|paddy|stone
JH palamu|Daltonganj and the old Palamu forts|paddy, maize|lac
JH ramgarh|Rajrappa Chhinnamasta temple; Patratu|paddy|coal, power, steel
JH ranchi|State capital; Hundru and Dassam falls; city of waterfalls|vegetables|HEC engineering, services
JH sahibganj|Rajmahal hills fossils; only Ganga port in Jharkhand|paddy|stone, port
JH seraikela-kharsawan|Seraikela Chhau dance (UNESCO ICH)|paddy|auto parts (Adityapur)
JH simdega|Hockey nursery of India|paddy|agriculture
JH west-singhbhum|Saranda forest, Asia's largest sal forest; iron ore|paddy|iron ore mining
JK anantnag|Martand Sun temple ruins; Pahalgam and Amarnath approach|rice, apples|tourism, horticulture
JK bandipore|Wular Lake, among Asia's largest freshwater lakes; Gurez valley|rice, apples|fishing
JK baramulla|Gulmarg ski resort; Uri hydro|apples, rice|tourism, hydro
JK budgam|Charar-e-Sharief shrine; Doodhpathri meadows|rice, apples|handicrafts
JK doda|Bhaderwah, 'mini Kashmir'; lavender farming|maize, lavender|horticulture
JK ganderbal|Sonamarg; Kheer Bhawani temple|rice, saffron|tourism
JK jammu|Winter capital; Raghunath temple; Vaishno Devi approach|basmati (R S Pura), wheat|trade, services
JK kathua|Gateway to J&K on the Ravi; Basohli painting (GI)|paddy, wheat|industrial estates
JK kishtwar|Kishtwar saffron and sapphire (Padder); Machail Mata|maize, saffron|hydro
JK kulgam|Apple orchards of south Kashmir|apples, rice|horticulture
JK kupwara|Bangus valley; Line of Control frontier|rice, maize|forest produce
JK poonch|Poonch fort; Mughal road's southern end|maize, rice|horticulture
JK pulwama|Saffron capital of India (Pampore, GI); milk district of Kashmir|saffron, apples|dairy, cricket-bat willow
JK rajouri|Mughal road; Dhangri and Rajouri forts|maize|horticulture
JK ramban|Banihal and the Chenab valley; Patnitop nearby|maize|hydro
JK reasi|Vaishno Devi shrine (Katra); Chenab rail bridge, world's highest|maize|pilgrimage
JK samba|Purmandal temples; Samba industrial estate|paddy, wheat|manufacturing
JK shopian|Apple bowl of Kashmir|apples|horticulture
JK srinagar|Dal Lake houseboats; Mughal gardens; papier-mache and pashmina|rice|tourism, handicrafts
JK udhampur|Northern Command HQ; Patnitop hill resort|maize, wheat|defence, tourism
KA bagalkote|Badami cave temples; Pattadakal (UNESCO); Aihole; Ilkal sarees (GI)|jowar, sugarcane|sugar, handloom
KA ballari|Ballari iron ore; jeans manufacturing hub|cotton, paddy|steel (JSW Vijayanagar), mining
KA belagavi|Gokak falls; Kittur Rani Chennamma; Belgaum kunda sweet|sugarcane, jowar|sugar, foundry
KA bengaluru-north|Successor of Bengaluru Rural district; Kempegowda International Airport at Devanahalli|grapes, ragi|aerospace, airport logistics
KA bengaluru-south|Renamed from Ramanagara (2025); Ramanagara silk cocoon market; 'Sholay' rocks|silk cocoons, mango|silk, toys (Channapatna, GI)
KA bengaluru-urban|India's Silicon Valley; Lalbagh and Cubbon Park||IT, aerospace, biotech
KA bidar|Bidar fort; Bidriware metal inlay (GI); Gurudwara Nanak Jhira|jowar, pulses|handicrafts
KA chamarajanagar|BR Hills and Bandipur tiger reserve; MM Hills temple|turmeric, ragi|granite
KA chikkaballapura|Nandi Hills; birthplace of Sir M. Visvesvaraya (Muddenahalli)|grapes, ragi|silk
KA chikkamagaluru|Coffee's Indian birthplace (Baba Budan Giri); Mullayanagiri peak|coffee, pepper|coffee
KA chitradurga|Chitradurga stone fort|groundnut, onion|ginning
KA dakshina-kannada|Mangaluru port; Dharmasthala; Yakshagana and coastal cuisine|areca, coconut, cashew|cashew, banking, port
KA davanagere|Benne dose (butter dosa); cotton-trading centre|maize, paddy|textiles
KA dharwad|Dharwad peda (GI); Hubballi-Dharwad twin cities; Hindustani music gharana|cotton, chilli|engineering
KA gadag|Gadag's Trikuteshwara temple; Lakkundi stepwells|cotton, onion|printing, handloom
KA hassan|Belur-Halebidu Hoysala temples (UNESCO); Shravanabelagola Gommateshwara|coffee, potato|coffee
KA haveri|Byadgi chilli (GI)|chilli, cotton|spices
KA kalaburagi|Gulbarga fort; Sharana Basaveshwara; toor dal bowl|pigeon pea, jowar|cement, dal mills
KA kodagu|Coffee and orange country; Talakaveri, source of the Kaveri|coffee, pepper, oranges|coffee, tourism
KA kolar|Kolar Gold Fields; Kolar's tomato markets|tomato, ragi|mining heritage, silk
KA koppal|Anegundi and Anjanadri hill near Hampi|paddy, maize|toy cluster
KA mandya|Sugar bowl of Karnataka; KRS dam; Srirangapatna|sugarcane, paddy|sugar
KA mysuru|Mysore Palace and Dasara; sandalwood and Mysore silk (GI)|paddy, tobacco|silk, tourism
KA raichur|Raichur thermal power; Hatti gold mines|cotton, paddy|power, gold
KA shivamogga|Jog Falls; Kuvempu's Kuppalli|areca, paddy|areca, power
KA tumakuru|Siddaganga mutt; coconut belt; Food Park|coconut, ragi|HAL helicopter factory
KA udupi|Krishna Matha and Udupi cuisine; Malpe beach; St Mary's Island|paddy, coconut, cashew|fishing, banking
KA uttara-kannada|Gokarna; Karwar naval base; Dandeli forests; Murudeshwar|areca, paddy|paper, port
KA vijayanagara|Hampi (UNESCO), capital of the Vijayanagara empire|sugarcane, paddy|steel, mining
KA vijayapura|Gol Gumbaz; grapes and raisins|grapes, jowar|wine, raisins
KA yadgir|Bhima and Krishna valleys; Yadgir fort|cotton, paddy|cement
KL alappuzha|Backwaters and houseboats; Nehru Trophy snake-boat race|paddy (Kuttanad), coconut|coir, tourism
KL ernakulam|Kochi port and Fort Kochi; Cochin shipyard; Infopark|coconut, pineapple (Vazhakulam)|port, shipbuilding, IT
KL idukki|Munnar tea; Idukki arch dam; Periyar tiger reserve (Thekkady)|cardamom, tea, pepper|tea, hydro
KL kannur|Theyyam ritual dance; handloom (GI)|coconut, cashew|handloom, beedi
KL kasaragod|Bekal Fort; Yakshagana border culture|areca, coconut|tourism
KL kollam|Cashew processing capital; Ashtamudi lake|cashew, coconut|cashew, coir
KL kottayam|Letters, lakes and latex: rubber, printing, literacy pioneer|rubber|rubber, publishing
KL kozhikode|Calicut, where Vasco da Gama landed; halwa and Malabar cuisine|coconut, pepper|timber, trade
KL malappuram|Kottakkal Ayurveda; Nilambur teak|coconut, areca|remittances, Ayurveda
KL palakkad|Palakkad Gap; Silent Valley National Park|paddy|textiles, industrial estate
KL pathanamthitta|Sabarimala Ayyappa temple; Aranmula mirror (GI) and boat race|rubber|remittances
KL thiruvananthapuram|State capital; Padmanabhaswamy temple; Kovalam; ISRO's VSSC|coconut|IT (Technopark), space
KL thrissur|Thrissur Pooram; Guruvayur temple; Athirappilly falls|coconut, paddy|gold jewellery
KL wayanad|Edakkal caves petroglyphs; coffee and spice hills|coffee, pepper|tourism
"""
