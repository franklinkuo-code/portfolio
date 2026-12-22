// Local preview: node serve.mjs [port]. Use this, not python -m http.server, which stalls on large files on this laptop.
import http from 'http'; import fs from 'fs'; import path from 'path';
const root=import.meta.dirname, T={'.js':'text/javascript','.html':'text/html','.css':'text/css'};
http.createServer((q,r)=>{let f=path.join(root,path.normalize(decodeURIComponent(q.url.split('?')[0]))); if(f.endsWith(path.sep))f+='index.html'; fs.readFile(f,(e,d)=>{ if(e){r.writeHead(404);return r.end()} r.writeHead(200,{'content-type':T[path.extname(f)]||'application/octet-stream','content-length':d.length}); r.end(d)})}).listen(+(process.argv[2] || 8000),'127.0.0.1');
console.log('http://127.0.0.1:' + (process.argv[2] || 8000));
