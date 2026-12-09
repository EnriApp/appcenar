import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import hbs from 'hbs';
import { registerHbsHelpers } from '../app/utils/hbsHelpers.js';

function collectFiles(dir, ext, results = []) {
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectFiles(fullPath, ext, results);
    } else if (entry.name.endsWith(ext)) {
      results.push(fullPath);
    }
  }
  return results;
}

const root = process.cwd();
const jsFiles = [
  path.join(root, 'server.js'),
  ...collectFiles(path.join(root, 'api'), '.js'),
  ...collectFiles(path.join(root, 'app'), '.js'),
  ...collectFiles(path.join(root, 'scripts'), '.js'),
];

for (const file of jsFiles) {
  execFileSync(process.execPath, ['--check', file], { stdio: 'inherit' });
}

const hbsInstance = hbs.create();
registerHbsHelpers(hbsInstance);

const partialsDir = path.join(root, 'app/views/partials');
for (const file of collectFiles(partialsDir, '.hbs')) {
  const name = path.basename(file, '.hbs');
  hbsInstance.registerPartial(name, fs.readFileSync(file, 'utf8'));
}

const viewFiles = collectFiles(path.join(root, 'app/views'), '.hbs');
for (const file of viewFiles) {
  const source = fs.readFileSync(file, 'utf8');
  hbsInstance.handlebars.precompile(source);
}

console.log(`Verified ${jsFiles.length} JavaScript files and ${viewFiles.length} Handlebars templates.`);
