require('./config.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const tempDir = path.join(root, '.nexa-tmp');
const cssPath = path.join(tempDir, 'nexa.css');
fs.mkdirSync(tempDir, { recursive: true });

const tailwindCli = require.resolve('tailwindcss/lib/cli.js');
const result = spawnSync(process.execPath, [
  tailwindCli,
  '-i', 'src/style.css',
  '--content', './src/*.{html,js}',
  '-o', path.relative(root, cssPath),
  '--minify',
], { cwd: root, stdio: 'inherit', env: process.env });

if (result.error) throw result.error;
if (result.status !== 0) process.exit(result.status || 1);
process.env.NEXA_CSS_PATH = cssPath;
require('../src/build.cjs');
