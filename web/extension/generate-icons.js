#!/usr/bin/env node
/* Generate PNG icons from SVG for Chrome extension */
const fs = require('fs');
const path = require('path');

const iconsDir = path.join(__dirname, 'icons');

// Create minimal valid PNG files (1x1 pixel as placeholder)
// In production, replace with real icons using sharp or canvas
function createPlaceholderPNG(size) {
  // Minimal valid PNG: 1x1 transparent pixel
  const pngHeader = Buffer.from([
    0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, // PNG signature
    0x00, 0x00, 0x00, 0x0D, 0x49, 0x48, 0x44, 0x52, // IHDR chunk
    0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01, // 1x1
    0x08, 0x06, 0x00, 0x00, 0x00, 0x1F, 0x15, 0xC4, // RGBA
    0x89, 0x00, 0x00, 0x00, 0x0A, 0x49, 0x44, 0x41, // IDAT
    0x54, 0x78, 0x9C, 0x62, 0x00, 0x00, 0x00, 0x02, 
    0x00, 0x01, 0xE5, 0x27, 0xDE, 0xFC, 0x00, 0x00,
    0x00, 0x00, 0x49, 0x45, 0x4E, 0x44, 0xAE, 0x42, // IEND
    0x60, 0x82
  ]);
  return pngHeader;
}

// Ensure icons directory exists
if (!fs.existsSync(iconsDir)) {
  fs.mkdirSync(iconsDir, { recursive: true });
}

// Generate placeholder icons
[16, 48, 128].forEach(size => {
  const file = path.join(iconsDir, `icon${size}.png`);
  if (!fs.existsSync(file)) {
    fs.writeFileSync(file, createPlaceholderPNG(size));
    console.log(`Created placeholder: icon${size}.png`);
  } else {
    console.log(`Exists: icon${size}.png`);
  }
});

console.log('\nNote: Replace these placeholders with real icons for production.');
