'use strict';
const http=require('node:http'), fs=require('node:fs'), path=require('node:path');
const crypto=require('node:crypto');
const routes=new Map([
  ['/', ['examples/index.html','text/html; charset=utf-8']],
  ['/renderfacet/protocol.js',['media/protocol.js','text/javascript; charset=utf-8']],
  ['/renderfacet/lens.js',['runtime/lens.js','text/javascript; charset=utf-8']]
]);
const server=http.createServer((req,res)=>{
  const entry=routes.get(req.url);
  if(!entry){res.writeHead(404);res.end();return;}
  fs.readFile(path.join(__dirname,'..',entry[0]),'utf8',(error,source)=>{
    if(error){res.writeHead(500);res.end('Failed to read demo asset.');return;}
    if(req.url==='/'){
      const digest=crypto.createHash('sha256').update(source,'utf8').digest('hex');
      source=source.replace('</head>','<meta name="renderfacet-revision" content="'+digest+'"></head>');
    }
    res.writeHead(200,{'Content-Type':entry[1],'Cache-Control':'no-store'});
    res.end(source);
  });
});
server.listen(5173,'127.0.0.1',()=>console.log('Renderfacet demo: http://127.0.0.1:5173'));
