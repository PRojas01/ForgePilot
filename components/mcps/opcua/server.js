#!/usr/bin/env node
const { spawn } = require('child_process');
const path = require('path');

const port = process.env.PORT || 8081;
const serverPy = path.join(__dirname, 'server.py');

const proc = spawn('python3', [serverPy, String(port)], {
  stdio: ['pipe', 'inherit', 'inherit'],
  env: { ...process.env },
});

process.on('SIGINT', () => proc.kill());
process.on('SIGTERM', () => proc.kill());
