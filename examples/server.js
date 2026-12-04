'use strict';
const http=require('node:http'), fs=require('node:fs'), path=require('node:path');
const routes=new Map([
  ['/', ['examples/index.html','text/html; charset=utf-8']],
  ['/renderfacet/protocol.js',['media/protocol.js','text/javascript; charset=utf-8']],
  ['/renderfacet/lens.js',['runtime/lens.js','text/javascript; charset=utf-8']]
]);
const server=http.createServer((req,res)=>{
  const entry=routes.get(req.url);
  if(!entry){res.writeHead(404);res.end();return;}
  res.writeHead(200,{'Content-Type':entry[1],'Cache-Control':'no-store'});
  fs.createReadStream(path.join(__dirname,'..',entry[0])).pipe(res);
});
server.listen(5173,'127.0.0.1',()=>console.log('Renderfacet demo: http://127.0.0.1:5173'));
