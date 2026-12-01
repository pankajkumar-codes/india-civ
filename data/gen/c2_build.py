import json,os,sys,colorsys
HERE=os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0,HERE)
from c1_states import build_states
# name|family|speakersMn (Census 2011, L1)|script
LANG = """Hindi|Indo-Aryan|528.3|Devanagari
Bengali|Indo-Aryan|97.2|Bengali-Assamese
Marathi|Indo-Aryan|83.0|Devanagari
Telugu|Dravidian|81.1|Telugu
Tamil|Dravidian|69.0|Tamil
Gujarati|Indo-Aryan|55.5|Gujarati
Urdu|Indo-Aryan|50.8|Perso-Arabic (Nastaliq)
Kannada|Dravidian|43.7|Kannada
Odia|Indo-Aryan|37.5|Odia
Malayalam|Dravidian|34.8|Malayalam
Punjabi|Indo-Aryan|33.1|Gurmukhi
Assamese|Indo-Aryan|15.3|Bengali-Assamese
Maithili|Indo-Aryan|13.6|Devanagari (historically Tirhuta)
Santali|Austroasiatic|7.4|Ol Chiki
Kashmiri|Indo-Aryan|6.8|Perso-Arabic; Devanagari
Nepali|Indo-Aryan|2.9|Devanagari
Sindhi|Indo-Aryan|2.8|Perso-Arabic; Devanagari
Dogri|Indo-Aryan|2.6|Devanagari
Konkani|Indo-Aryan|2.3|Devanagari; Roman; Kannada
Manipuri (Meitei)|Tibeto-Burman|1.8|Meitei Mayek; Bengali
Bodo|Tibeto-Burman|1.5|Devanagari
Sanskrit|Indo-Aryan|0.025|Devanagari
English|Germanic|0.26|Latin
Bhili|Indo-Aryan|10.4|Devanagari; Gujarati
Gondi|Dravidian|2.98|Devanagari; Telugu; Gunjala Gondi
Kurukh|Dravidian|1.99|Devanagari; Tolong Siki
Tulu|Dravidian|1.85|Kannada; Tigalari
Khandeshi|Indo-Aryan|1.86|Devanagari
Khasi|Austroasiatic|1.43|Latin
Ho|Austroasiatic|1.42|Warang Citi; Devanagari
Garo|Tibeto-Burman|1.15|Latin
Mundari|Austroasiatic|1.13|Devanagari; Latin
Kokborok|Tibeto-Burman|1.01|Latin; Bengali
Kui|Dravidian|0.94|Odia
Mizo|Tibeto-Burman|0.83|Latin
Halbi|Indo-Aryan|1.2|Devanagari
Tangkhul|Tibeto-Burman|0.18|Latin
Ao|Tibeto-Burman|0.26|Latin
Konyak|Tibeto-Burman|0.25|Latin
Lepcha|Tibeto-Burman|0.07|Lepcha (Rong)
Ladakhi (Bhoti)|Tibeto-Burman|0.11|Tibetan
Nicobarese|Austroasiatic|0.05|Latin
Bhojpuri (counted under Hindi)|Indo-Aryan|50.6|Devanagari; Kaithi
Rajasthani (counted under Hindi)|Indo-Aryan|25.8|Devanagari
Chhattisgarhi (counted under Hindi)|Indo-Aryan|16.2|Devanagari
Magahi (counted under Hindi)|Indo-Aryan|12.7|Devanagari"""
RANGES = {"Indo-Aryan":(0,48,0.70),"Dravidian":(95,150,0.55),"Tibeto-Burman":(265,305,0.50),"Austroasiatic":(170,190,0.60),"Germanic":(210,215,0.25)}
rows=[l.split("|") for l in LANG.splitlines()]
fam_items={}
for r in rows: fam_items.setdefault(r[1],[]).append(r)
langs=[]
for fam,items in fam_items.items():
    h0,h1,sat=RANGES[fam]; n=len(items)
    for k,r in enumerate(items):
        h=(h0+(h1-h0)*(k/(max(n-1,1))))/360
        l=[0.42,0.55,0.66][k%3]
        rr,gg,bb=colorsys.hls_to_rgb(h,l,sat)
        langs.append({"name":r[0],"family":fam,"speakersMn":float(r[2]),"script":r[3],"color":"#%02x%02x%02x"%(round(rr*255),round(gg*255),round(bb*255))})
UNESCO = [("Kutiyattam, Sanskrit theatre",2008,"KL"),("Tradition of Vedic chanting",2008,None),("Ramlila, the traditional performance of the Ramayana",2008,"UP"),
 ("Ramman, religious festival and ritual theatre of the Garhwal Himalayas",2009,"UT"),("Mudiyettu, ritual theatre and dance drama of Kerala",2010,"KL"),
 ("Kalbelia folk songs and dances of Rajasthan",2010,"RJ"),("Chhau dance",2010,"JH"),("Buddhist chanting of Ladakh",2012,"LA"),
 ("Sankirtana, ritual singing, drumming and dancing of Manipur",2013,"MN"),("Traditional brass and copper craft of utensil making among the Thatheras of Jandiala Guru",2014,"PB"),
 ("Yoga",2016,None),("Nowruz (multinational inscription)",2016,None),("Kumbh Mela",2017,None),("Durga Puja in Kolkata",2021,"WB"),("Garba of Gujarat",2023,"GJ"),("Deepavali",2025,None)]
un=[]
for n,y,s in UNESCO:
    e={"name":n,"year":y}
    if s: e["state"]=s
    un.append(e)
d={"states":build_states(),"languages":langs,"unescoIntangible":un}
json.dump(d,open(os.path.join(HERE,'..','culture.json'),'w'),indent=1,ensure_ascii=False)
print({k:len(v) for k,v in d.items()})
