import re,sys,pathlib
from pypdf import PdfReader
import pypdfium2
root=pathlib.Path('output')
f=root/('ejecutivo-'+sys.argv[2]+'.pdf')
d=PdfReader(f,strict=True)
assert len(d.pages)==len(d.outline)==int(sys.argv[1])
for i,page in enumerate(d.pages):
    assert not list(page.images)
    assert d.get_destination_page_number(d.outline[i])==i
    assert abs(page.mediabox.width*25.4/72-594)<.1
    assert abs(page.mediabox.height*25.4/72-420)<.1
t=d.pages[0].extract_text()
assert '16,00 m' in t and '1 : 50' in t
assert '1 : 100' in d.pages[5].extract_text()
assert '1 : 20' in d.pages[6].extract_text()
doc=pypdfium2.PdfDocument(f)
for i,page in enumerate(doc):
    if i in (0,2,3,5,6,9,len(doc)-1):
        page.render(scale=.67).to_pil().save(root/f'emision-{i}.png')
tables=PdfReader(root/'tablas.pdf',strict=True)
assert len(tables.pages)==2
text=''.join(page.extract_text() for page in tables.pages)
assert len(re.findall(r'Total general',text))==1
assert sorted(map(int,re.findall(r'Tipo (\d+)',text)))==list(range(1,95))

