import json,sys
sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from h1_empires import build_eras,build_empires
from h2_sites import build_sites,build_events
d={"eras":build_eras(),"empires":build_empires(),"sites":build_sites(),"events":sorted(build_events(),key=lambda e:e["year"])}
json.dump(d,open(__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'..','history.json'),'w'),indent=1,ensure_ascii=False)
print({k:len(v) for k,v in d.items()})
