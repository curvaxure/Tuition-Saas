import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const root = process.argv[2];
const port = +process.argv[3] || 8082;
http
  .createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0]);
    if (p.startsWith('/_blob/')) {
      res.writeHead(200, { 'content-type': 'text/css' });
      return fs.createReadStream(path.join(root, 'shared.css')).pipe(res);
    }
    if (p.endsWith('support.js')) {
      res.writeHead(200, { 'content-type': 'text/javascript' });
      return res.end('');
    }
    const f = path.join(root, p);
    if (!f.startsWith(root) || !fs.existsSync(f)) {
      res.writeHead(404);
      return res.end();
    }
    res.writeHead(200, {
      'content-type': f.endsWith('.html')
        ? 'text/html'
        : f.endsWith('.css')
          ? 'text/css'
          : 'application/octet-stream',
    });
    fs.createReadStream(f).pipe(res);
  })
  .listen(port, '127.0.0.1');
