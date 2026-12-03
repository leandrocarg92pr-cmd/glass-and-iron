const fs=require('fs');const s=fs.readFileSync('/home/claude/tx/i18n.js','utf8');
const blocks=[...s.matchAll(/Object\.assign\(I18N\.es, \{[\s\S]*?\n?\}\);/g)].map(m=>m[0]);
fs.writeFileSync('/tmp/fr/d.js','const I18N={es:{}};\n'+blocks.join('\n')+'\nmodule.exports=I18N;');
