"""Census 2011 district name (as in the PCA tables) -> current district name, per current state id.
Covers renames (Allahabad -> Prayagraj, Gurgaon -> Gurugram, ...), spelling changes and the AP/TG and J&K/Ladakh
splits. Districts not listed match by normalised name."""

CENSUS_ALIAS = {
    ("JK", "Badgam"): "Budgam", ("JK", "Punch"): "Poonch", ("JK", "Baramula"): "Baramulla",
    ("JK", "Shupiyan"): "Shopian", ("LA", "Leh(Ladakh)"): "Leh",
    ("HP", "Lahul & Spiti"): "Lahaul and Spiti",
    ("PB", "Shahid Bhagat Singh Nagar"): "Shaheed Bhagat Singh Nagar", ("PB", "Muktsar"): "Sri Muktsar Sahib",
    ("UT", "Garhwal"): "Pauri Garhwal", ("UT", "Hardwar"): "Haridwar",
    ("HR", "Gurgaon"): "Gurugram", ("HR", "Mewat"): "Nuh",
    ("DL", "North West"): "North West Delhi", ("DL", "North"): "North Delhi", ("DL", "North East"): "North East Delhi",
    ("DL", "East"): "East Delhi", ("DL", "Central"): "Central Delhi", ("DL", "West"): "West Delhi",
    ("DL", "South West"): "South West Delhi", ("DL", "South"): "South Delhi",
    ("RJ", "Ganganagar"): "Sri Ganganagar", ("RJ", "Jhunjhunun"): "Jhunjhunu", ("RJ", "Jalor"): "Jalore",
    ("RJ", "Chittaurgarh"): "Chittorgarh",
    ("UP", "Jyotiba Phule Nagar"): "Amroha", ("UP", "Mahamaya Nagar"): "Hathras", ("UP", "Budaun"): "Badaun",
    ("UP", "Kheri"): "Lakhimpur Kheri", ("UP", "Allahabad"): "Prayagraj", ("UP", "Faizabad"): "Ayodhya",
    ("UP", "Shrawasti"): "Shravasti", ("UP", "Mahrajganj"): "Maharajganj",
    ("UP", "Sant Ravidas Nagar (Bhadohi)"): "Sant Ravidas Nagar", ("UP", "Kanshiram Nagar"): "Kasganj",
    ("BR", "Pashchim Champaran"): "West Champaran", ("BR", "Purba Champaran"): "East Champaran",
    ("BR", "Kaimur (Bhabua)"): "Kaimur",
    ("SK", "North  District"): "Mangan", ("SK", "West District"): "Gyalshing", ("SK", "South District"): "Namchi",
    ("SK", "East District"): "Gangtok",
    ("NL", "Zunheboto"): "Zünheboto", ("MZ", "Saiha"): "Siaha",
    ("ML", "Jaintia Hills"): "West Jaintia Hills", ("AS", "Karimganj"): "Sribhumi",
    ("WB", "Darjiling"): "Darjeeling", ("WB", "Koch Bihar"): "Cooch Behar", ("WB", "Maldah"): "Malda",
    ("WB", "Barddhaman"): "Purba Bardhaman", ("WB", "North Twenty Four Parganas"): "North 24 Parganas",
    ("WB", "Hugli"): "Hooghly", ("WB", "Puruliya"): "Purulia", ("WB", "Haora"): "Howrah",
    ("WB", "South Twenty Four Parganas"): "South 24 Parganas",
    ("JH", "Purbi Singhbhum"): "East Singhbhum", ("JH", "Pashchimi Singhbhum"): "West Singhbhum",
    ("JH", "Saraikela-Kharsawan"): "Seraikela-Kharsawan",
    ("OR", "Jajapur"): "Jajpur", ("OR", "Anugul"): "Angul", ("OR", "Baudh"): "Boudh",
    ("CT", "Kabeerdham"): "Kabirdham", ("CT", "Dakshin Bastar Dantewada"): "Dantewada",
    ("MP", "Khargone (West Nimar)"): "Khargone", ("MP", "Hoshangabad"): "Narmadapuram",
    ("MP", "Narsimhapur"): "Narsinghpur", ("MP", "Khandwa (East Nimar)"): "Khandwa",
    ("GJ", "Kachchh"): "Kutch", ("GJ", "Ahmadabad"): "Ahmedabad", ("GJ", "Dohad"): "Dahod",
    ("GJ", "The Dangs"): "Dangs", ("DH", "Dadra & Nagar Haveli"): "Dadra and Nagar Haveli",
    ("MH", "Buldana"): "Buldhana", ("MH", "Aurangabad"): "Chhatrapati Sambhajinagar",
    ("MH", "Mumbai"): "Mumbai City", ("MH", "Raigarh"): "Raigad", ("MH", "Ahmadnagar"): "Ahilyanagar",
    ("MH", "Bid"): "Beed", ("MH", "Osmanabad"): "Dharashiv",
    ("TG", "Mahbubnagar"): "Mahabubnagar",
    ("AP", "Y.S.R."): "YSR Kadapa", ("AP", "Anantapur"): "Anantapuramu",
    ("KA", "Belgaum"): "Belagavi", ("KA", "Bagalkot"): "Bagalkote", ("KA", "Bijapur"): "Vijayapura",
    ("KA", "Bellary"): "Ballari", ("KA", "Shimoga"): "Shivamogga", ("KA", "Chikmagalur"): "Chikkamagaluru",
    ("KA", "Tumkur"): "Tumakuru", ("KA", "Bangalore"): "Bengaluru Urban", ("KA", "Mysore"): "Mysuru",
    ("KA", "Gulbarga"): "Kalaburagi", ("KA", "Bangalore Rural"): "Bengaluru North",
    ("KA", "Ramanagara"): "Bengaluru South", ("KA", "Kodagu"): "Kodagu",
    ("TN", "Kancheepuram"): "Kanchipuram", ("TN", "Sivaganga"): "Sivagangai", ("TN", "Thoothukkudi"): "Thoothukudi",
    ("TN", "The Nilgiris"): "The Nilgiris",
    ("AN", "Nicobars"): "Nicobar", ("AN", "North  & Middle Andaman"): "North and Middle Andaman",
}

# 2011 Census districts that the Local Government Directory (LGD, read 30 Nov 2026) counts as part of another
# current district: their Census 2011 counts are added to that district's (rates recomputed from the summed counts).
CENSUS_MERGE = {
    ("PY", "Mahe"): "Puducherry",   # LGD: Mahe is a sub-district of Puducherry district
    ("PY", "Yanam"): "Puducherry",  # LGD: Yanam is a sub-district of Puducherry district
}
