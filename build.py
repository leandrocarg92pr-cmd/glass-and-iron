import os, sys
os.chdir(os.path.dirname(os.path.abspath(__file__)))     # run from any folder
read = lambda f: open(f, encoding='utf-8').read()        # UTF-8 and LF on every OS (Windows defaults to cp1252 and CRLF)
s=read('shell.html')
for tag,f in [('/*ENGINE*/','engine.js'),('/*TUBE*/','tube.js'),('/*TEMPLATES*/','templates.js'),('/*MANUAL*/','manual.js'),('/*MANUALES*/','manual_es.js'),('/*UI*/','ui.js'),('/*LIBUI*/','libui.js'),('/*FOM*/','fomui.js'),('/*SPICEUI*/','spiceui.js'),('/*I18N*/','i18n.js'),('/*SCHEM*/','schem.js'),('/*DRVUI*/','drvui.js'),('/*OPTUI*/','optui.js'),('/*ZOBUI*/','zobui.js'),('/*ABUI*/','abui.js')]:
    s=read(f).join(s.split(tag))
open('index.html','w',encoding='utf-8',newline='\n').write(s)
print(len(s))
