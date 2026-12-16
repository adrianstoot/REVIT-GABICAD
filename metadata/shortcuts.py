import pymupdf as pdf,glob,json
out={}
for page in pdf.open(glob.glob('../atajos*pdf')[0]):
 words=page.get_text('words')
 for x,y,_,_,name,*etc in words:
  if 500<x<513 and (name.startswith('ID_') or name.startswith('Control_')):
   label=' '.join(w[4] for w in words if w[0]<499 and abs(w[1]-y)<2)
   keys=' '.join(w[4] for w in words if 815<w[0]<894 and abs(w[1]-y)<2)
   if label:out[name]={'name':label,'keys':keys,'page':page.number+1}
print(len(out))
with open('metadata/commands-es.json','w',encoding='utf-8') as f:json.dump(out,f,ensure_ascii=False,indent=2)
