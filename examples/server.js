'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const server = http.createServer((req,res) => {
  if (req.url !== '/') { res.writeHead(404); res.end(); return; }
  res.writeHead(200, {'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});
  fs.createReadStream(path.join(__dirname,'index.html')).pipe(res);
});
server.listen(5173,'127.0.0.1',()=>console.log('Renderfacet demo: http://127.0.0.1:5173'));
