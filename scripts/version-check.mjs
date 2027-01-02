import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const pkg = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'));
const lock = JSON.parse(readFileSync(resolve(root, 'package-lock.json'), 'utf8'));
const version = readFileSync(resolve(root, 'VERSION'), 'utf8').trim();
const errors = [];

if (!/^\d+\.\d+\.\d+$/.test(version)) errors.push(`VERSION is not semver: ${JSON.stringify(version)}`);
if (pkg.version !== version) errors.push(`package.json ${pkg.version} != VERSION ${version}`);
if (lock.version !== version) errors.push(`package-lock.json root ${lock.version} != VERSION ${version}`);
if (lock.packages?.['']?.version !== version) errors.push(`package-lock package version != VERSION ${version}`);

const html = readFileSync(resolve(root, 'index.html'), 'utf8');
if (!html.includes('<div id="app">')) errors.push('index.html missing #app root');
if (!html.includes('viewport-fit=cover')) errors.push('index.html missing safe-area viewport');
if (!html.includes('apple-mobile-web-app-capable')) errors.push('index.html missing iOS standalone meta');

if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log(`Version ${version} is consistent across VERSION, package.json and package-lock.json.`);
