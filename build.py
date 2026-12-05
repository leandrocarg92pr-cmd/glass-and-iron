import sys
s=open('shell.html').read()
for tag,f in [('/*ENGINE*/','engine.js'),('/*TUBE*/','tube.js'),('/*TEMPLATES*/','templates.js'),('/*MANUAL*/','manual.js'),('/*MANUALES*/','manual_es.js'),('/*UI*/','ui.js'),('/*LIBUI*/','libui.js'),('/*FOM*/','fomui.js'),('/*SPICEUI*/','spiceui.js'),('/*I18N*/','i18n.js'),('/*SCHEM*/','schem.js'),('/*DRVUI*/','drvui.js'),('/*OPTUI*/','optui.js'),('/*ZOBUI*/','zobui.js')]:
    s=open(f).read().join(s.split(tag))
open('index.html','w').write(s)
print(len(s))
