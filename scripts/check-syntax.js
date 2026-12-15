// Syntax-checks every JavaScript module of the app (js/) without a browser, in well under a second.
// Also checks that index.html has no inline script left: all code lives in js/.
import {readdirSync, readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {join, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const files = readdirSync(join(root, 'js')).filter(f => f.endsWith('.js')).map(f => join('js', f));
let failed = false;
for (const f of files) {
  try {
    execFileSync(process.execPath, ['--check', join(root, f)], {stdio: 'pipe'});
  } catch (e) {
    failed = true;
    console.error(`Syntax error in ${f}:\n${String(e.stderr).trim()}\n`);
  }
}
if (/<script>(?!\s*<\/script>)/.test(readFileSync(join(root, 'index.html'), 'utf8'))) {
  failed = true;
  console.error('index.html has an inline <script>: move the code to a module in js/.');
}
if (failed) process.exit(1);
console.log(`${files.length} modules, syntax OK`);
