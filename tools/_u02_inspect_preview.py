from pathlib import Path
import re
p = Path(r'D:/Lumivance/docs/ui3/Lumivance-Preview.html')
c = p.read_text(encoding='utf-8')
for name in ['today','life','assistant','memory','profile']:
    m = re.search(rf'function {name}\(\)\{{', c)
    print(name, 'at', m.start() if m else None)
# dock / tabbar
for pat in ['class="dock"', 'class="tabs"', 'class="navdock"', 'gooey', 'mainPages', 'bottom-nav', 'class="bar"']:
    print(pat, c.find(pat))
# find dock rendering
i = c.find('mainPages.map')
print('mainPages.map', i)
if i>0: print(c[i:i+800])
