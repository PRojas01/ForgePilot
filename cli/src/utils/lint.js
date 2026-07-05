#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..', '..');
const COMPONENTS = ['agents', 'skills', 'commands', 'mcps', 'hooks', 'settings', 'loops', 'actions'];

let exitCode = 0;

function lintComponentDir(category) {
  const dir = path.join(ROOT, 'components', category);
  if (!fs.existsSync(dir)) return;
  const items = fs.readdirSync(dir).filter(f =>
    fs.statSync(path.join(dir, f)).isDirectory()
  );
  for (const item of items) {
    const itemDir = path.join(dir, item);
    const files = fs.readdirSync(itemDir);
    if (!files.includes('CLAUDE.md')) {
      console.error(`Missing CLAUDE.md in ${category}/${item}`);
      exitCode = 1;
    }
  }
}

COMPONENTS.forEach(lintComponentDir);
process.exit(exitCode);
