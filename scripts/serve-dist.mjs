import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = resolve(fileURLToPath(new URL('..', import.meta.url)));
const distributionRoot = resolve(projectRoot, 'dist/silver2/browser');
const host = '127.0.0.1';
const port = 4200;
const contentTypes = new Map([
  ['.css', 'text/css; charset=utf-8'],
  ['.html', 'text/html; charset=utf-8'],
  ['.ico', 'image/x-icon'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'],
  ['.map', 'application/json; charset=utf-8'],
  ['.png', 'image/png'],
  ['.svg', 'image/svg+xml'],
  ['.txt', 'text/plain; charset=utf-8'],
  ['.webp', 'image/webp'],
  ['.woff', 'font/woff'],
  ['.woff2', 'font/woff2'],
]);

export function resolveRequestFile(urlPath, root = distributionRoot) {
  let decodedPath;
  try {
    decodedPath = decodeURIComponent(new URL(urlPath, 'http://localhost').pathname);
  } catch {
    return null;
  }

  const relativePath = decodedPath.replace(/^\/+/, '');
  const candidate = resolve(root, relativePath);
  if (candidate !== root && !candidate.startsWith(`${root}${sep}`)) return null;

  if (existsSync(candidate) && statSync(candidate).isFile()) return candidate;
  if (extname(candidate)) return null;

  const indexPath = resolve(root, 'index.html');
  return existsSync(indexPath) ? indexPath : null;
}

export function createStaticHandler(root = distributionRoot) {
  return (request, response) => {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      response.writeHead(405, { Allow: 'GET, HEAD' });
      response.end();
      return;
    }

    const filePath = resolveRequestFile(request.url ?? '/', root);
    if (!filePath) {
      response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      response.end('Not found');
      return;
    }

    response.writeHead(200, {
      'Cache-Control': /\.([a-f0-9_-]{8,})\./i.test(filePath)
        ? 'public, max-age=31536000, immutable'
        : 'no-cache',
      'Content-Type': contentTypes.get(extname(filePath)) ?? 'application/octet-stream',
      'Referrer-Policy': 'no-referrer',
      'X-Content-Type-Options': 'nosniff',
    });
    if (request.method === 'HEAD') {
      response.end();
      return;
    }
    createReadStream(filePath).pipe(response);
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (!existsSync(resolve(distributionRoot, 'index.html'))) {
    console.error('Silver2 production build not found. Run `yarn build` first.');
    process.exitCode = 1;
  } else {
    createServer(createStaticHandler()).listen(port, host, () => {
      console.log(`Silver2 production build: http://localhost:${port}/`);
    });
  }
}
