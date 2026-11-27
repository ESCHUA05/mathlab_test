import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';

const assets=new Map([
  ['/','index.html'],['/index.html','index.html'],['/mark.svg','mark.svg'],
  ['/style.css','style.css'],...['app','math','plot','controls','linear','signals','analysis','sandbox'].map(name=>['/'+name+'.mjs',name+'.mjs'])
]);
const mime={html:'text/html',svg:'image/svg+xml',css:'text/css',mjs:'text/javascript'};
const host='127.0.0.1', port=Number(process.argv[2]||4173);
createServer(async(req,res)=>{
  const path=new URL(req.url,'http://localhost').pathname, name=assets.get(path);
  if(!name){res.writeHead(404);res.end('Not found');return;}
  try{
    const data=await readFile(new URL('./'+name,import.meta.url));
    res.writeHead(200,{'Content-Type':mime[name.split('.').at(-1)]+'; charset=utf-8','Cache-Control':'no-store'});
    res.end(data);
  }catch{
    res.writeHead(500);res.end('Asset unavailable');
  }
}).listen(port,host,()=>console.log('MathLab preview http://'+host+':'+port));
