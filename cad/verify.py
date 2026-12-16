from pathlib import Path
import math
import ezdxf
import pypdfium2 as pdfium
from pypdf import PdfReader

root=Path("output")
pdf=PdfReader(root/'Documentos.pdf', strict=True)
assert len(pdf.pages)==len(pdf.outline)==4
assert 'Sección A–A' in pdf.outline[2].title
for i,b in enumerate(pdf.outline):
    assert i==pdf.get_destination_page_number(b)
    assert 'Ático' in pdf.pages[i].extract_text()
    assert not list(pdf.pages[i].images)
    assert '1 : 50' in pdf.pages[i].extract_text()
assert "10,00 m" in pdf.pages[0].extract_text()
# Actual 10 m dimension line at 1:50 must measure 200 mm on paper.
import re
pairs=re.findall(rb"(-?[\d.]+) (-?[\d.]+) m (-?[\d.]+) (-?[\d.]+) l S",pdf.pages[0].get_contents().get_data())
assert any(abs(math.hypot(float(x)-float(u),float(y)-float(v))*25.4/72-200)<.02 for x,y,u,v in pairs)
doc=pdfium.PdfDocument(root/'Documentos.pdf')
for i,page in enumerate(doc):
    page.render(scale=.79).to_pil().save(root/f'prueba-{i}.png')
for name,u in [('Milímetros',4),('Centímetros',5),('Metros',6)]:
    a,b=[ezdxf.readfile(root/(name+'.'+s)) for s in ('dxf','retorno.dxf')]
    for cad in [a,b]:
        audit=cad.audit()
        assert not audit.errors and not audit.fixes
        assert cad.dxfversion=='AC1032' and cad.units==u
    before,after=list(a.modelspace()),list(b.modelspace())
    assert len(before)==len(after)
    for e,f in zip(before,after):
        assert e.dxftype()==f.dxftype() and e.dxf.layer==f.dxf.layer
        for key in ['start','end','center','insert','radius','height','start_angle','end_angle','text']:
            if not e.dxf.hasattr(key): continue
            x,y=e.dxf.get(key),f.dxf.get(key)
            if isinstance(x,str): assert x==y
            elif hasattr(x,'isclose'):assert x.isclose(y,abs_tol=1e-6)
            else:assert math.isclose(x,y,abs_tol=1e-6)
        if e.dxftype()=='LWPOLYLINE':
            assert list(e.vertices())==list(f.vertices()) and e.closed==f.closed
print("PDF 1.4 · 4 marcadores enlazados, 4 páginas vectoriales. DXF antes y después · geometría y textos verificados en tres unidades.")
