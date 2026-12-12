import { createServer } from 'node:http';
import { readFile, realpath } from 'node:fs/promises';
import { dirname, extname, relative, resolve, isAbsolute, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = await realpath(resolve(dirname(fileURLToPath(import.meta.url)), 'dist'));
const port = Number(process.env.GAME_PORT || 4173);
const types = {
  '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8',
  '.mjs':'text/javascript; charset=utf-8', '.css':'text/css; charset=utf-8',
  '.txt':'text/plain; charset=utf-8', '.json':'application/json',
  '.svg':'image/svg+xml', '.png':'image/png', '.webp':'image/webp',
  '.jpg':'image/jpeg', '.jpeg':'image/jpeg', '.glb':'model/gltf-binary',
  '.gltf':'model/gltf+json', '.ogg':'audio/ogg', '.wav':'audio/wav', '.mp3':'audio/mpeg'
};
const isInside = path => {
  const rel = relative(root, path);
  return rel && !isAbsolute(rel) && rel !== '..' && !rel.startsWith('..'+sep);
};
createServer(async (req, res) => {
  if(req.method!=='GET' && req.method!=='HEAD'){
    res.writeHead(405, {Allow:'GET, HEAD'}).end(); return;
  }
  try{
    const pathname=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
    const path=resolve(root, pathname==='/' ? 'index.html' : '.'+pathname);
    if(!isInside(path)) throw Error('Invalid path');
    const actual=await realpath(path);
    if(!isInside(actual)) throw Error('Invalid path');
    const content=await readFile(actual);
    res.writeHead(200, {
      'Content-Type':types[extname(actual)] || 'application/octet-stream',
      'Content-Length':content.length, 'Cache-Control':'no-store',
      'X-Content-Type-Options':'nosniff'
    }).end(req.method==='HEAD' ? undefined : content);
  }catch{
    res.writeHead(404, {'Content-Type':'text/plain; charset=utf-8'}).end('Subor nenajdeny.');
  }
}).on('error', error => {
  console.error(error.code==='EADDRINUSE' ? 'Port '+port+' je obsadeny. Zastav stary server, alebo nastav GAME_PORT.' : error.message);
  process.exitCode=1;
}).listen(port,'127.0.0.1',()=>console.log('Let kanonom: http://127.0.0.1:'+port+'/ (ukoncis cez Ctrl+C)'));
