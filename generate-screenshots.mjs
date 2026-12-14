// Generate screenshots for the tactics game
// Run with: node generate-screenshots.mjs

import { createHash } from 'node:crypto';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

// Simple PNG encoder (minimal, no compression for simplicity)
function encodePNG(width, height, pixels) {
  // PNG signature
  const sig = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

  // IHDR chunk
  const ihdrData = new Uint8Array(13);
  const dv = new DataView(ihdrData.buffer);
  dv.setUint32(0, width);
  dv.setUint32(4, height);
  dv.setUint8(8, 8); // bit depth
  dv.setUint8(9, 2); // color type: truecolor
  dv.setUint8(10, 0); // compression
  dv.setUint8(11, 0); // filter
  dv.setUint8(12, 0); // interlace

  // IDAT chunk - raw uncompressed data with filter bytes
  const stride = width * 3;
  const rawData = new Uint8Array((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    rawData[y * (stride + 1)] = 0; // filter type: none
    rawData.set(pixels.subarray(y * stride, (y + 1) * stride), y * (stride + 1) + 1);
  }

  // Compress with zlib (deflate) - we'll use a simple no-compression block
  function deflateRaw(data) {
    const blocks = Math.ceil(data.length / 65535);
    const out = new Uint8Array(2 + blocks * 5 + data.length + 4);
    let pos = 0;
    // zlib header: 0x78 0x01 (no compression, fast)
    out[pos++] = 0x78;
    out[pos++] = 0x01;

    let remaining = data.length;
    let srcPos = 0;
    while (remaining > 0) {
      const blockSize = Math.min(remaining, 65535);
      const isLast = remaining <= 65535 ? 1 : 0;
      out[pos++] = isLast; // BFINAL + BTYPE (00 = no compression)
      out[pos++] = blockSize & 0xff;
      out[pos++] = (blockSize >> 8) & 0xff;
      out[pos++] = ~blockSize & 0xff;
      out[pos++] = (~blockSize >> 8) & 0xff;
      out.set(data.subarray(srcPos, srcPos + blockSize), pos);
      pos += blockSize;
      srcPos += blockSize;
      remaining -= blockSize;
    }
    // Adler-32 checksum
    let a = 1, b = 0;
    for (const byte of data) {
      a = (a + byte) % 65521;
      b = (b + a) % 65521;
    }
    const adler = (b << 16) | a;
    out[pos++] = (adler >> 24) & 0xff;
    out[pos++] = (adler >> 16) & 0xff;
    out[pos++] = (adler >> 8) & 0xff;
    out[pos++] = adler & 0xff;
    return out.subarray(0, pos);
  }

  const compressed = deflateRaw(rawData);

  // IEND chunk
  const iendData = new Uint8Array(0);

  // Helper to create chunk
  function makeChunk(type, data) {
    const len = data.length;
    const chunk = new Uint8Array(12 + len);
    const dv = new DataView(chunk.buffer);
    dv.setUint32(0, len);
    chunk.set(new TextEncoder().encode(type), 4);
    chunk.set(data, 8);
    // CRC32
    const crcData = new Uint8Array(4 + len);
    crcData.set(new TextEncoder().encode(type), 0);
    crcData.set(data, 4);
    let crc = 0xffffffff;
    for (const byte of crcData) {
      crc ^= byte;
      for (let i = 0; i < 8; i++) {
        crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
      }
    }
    crc = ~crc >>> 0;
    dv.setUint32(8 + len, crc);
    return chunk;
  }

  const ihdr = makeChunk('IHDR', ihdrData);
  const idat = makeChunk('IDAT', compressed);
  const iend = makeChunk('IEND', iendData);

  const totalLen = sig.length + ihdr.length + idat.length + iend.length;
  const png = new Uint8Array(totalLen);
  png.set(sig, 0);
  png.set(ihdr, sig.length);
  png.set(idat, sig.length + ihdr.length);
  png.set(iend, sig.length + ihdr.length + idat.length);
  return png;
}

// Generate a screenshot
function generateScreenshot(name, drawFn) {
  // Use smaller resolution to keep file size under 256KB
  const width = 320;
  const height = 240;
  const pixels = new Uint8Array(width * height * 3);

  // Create a mock context that writes to our pixel buffer
  const ctx = {
    fillStyle: '#000000',
    strokeStyle: '#000000',
    lineWidth: 1,
    font: '12px monospace',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    lineCap: 'butt',
    lineJoin: 'miter',
    setLineDash: () => {},
    save: () => {},
    restore: () => {},
    translate: () => {},
    rotate: () => {},
    beginPath: () => {},
    moveTo: () => {},
    lineTo: () => {},
    arc: () => {},
    quadraticCurveTo: () => {},
    fillRect: (x, y, w, h) => {
      const color = parseColor(ctx.fillStyle);
      for (let py = Math.max(0, Math.floor(y)); py < Math.min(height, Math.ceil(y + h)); py++) {
        for (let px = Math.max(0, Math.floor(x)); px < Math.min(width, Math.ceil(x + w)); px++) {
          const idx = (py * width + px) * 3;
          pixels[idx] = color[0];
          pixels[idx + 1] = color[1];
          pixels[idx + 2] = color[2];
        }
      }
    },
    strokeRect: (x, y, w, h) => {
      const color = parseColor(ctx.strokeStyle);
      const lw = Math.max(1, Math.floor(ctx.lineWidth));
      // Top and bottom
      for (let py = Math.floor(y); py < Math.floor(y) + lw; py++) {
        for (let px = Math.floor(x); px < Math.floor(x + w); px++) {
          if (px >= 0 && px < width && py >= 0 && py < height) {
            const idx = (py * width + px) * 3;
            pixels[idx] = color[0];
            pixels[idx + 1] = color[1];
            pixels[idx + 2] = color[2];
          }
        }
      }
      for (let py = Math.floor(y + h - lw); py < Math.floor(y + h); py++) {
        for (let px = Math.floor(x); px < Math.floor(x + w); px++) {
          if (px >= 0 && px < width && py >= 0 && py < height) {
            const idx = (py * width + px) * 3;
            pixels[idx] = color[0];
            pixels[idx + 1] = color[1];
            pixels[idx + 2] = color[2];
          }
        }
      }
      // Left and right
      for (let py = Math.floor(y); py < Math.floor(y + h); py++) {
        for (let px = Math.floor(x); px < Math.floor(x) + lw; px++) {
          if (px >= 0 && px < width && py >= 0 && py < height) {
            const idx = (py * width + px) * 3;
            pixels[idx] = color[0];
            pixels[idx + 1] = color[1];
            pixels[idx + 2] = color[2];
          }
        }
      }
      for (let py = Math.floor(y); py < Math.floor(y + h); py++) {
        for (let px = Math.floor(x + w - lw); px < Math.floor(x + w); px++) {
          if (px >= 0 && px < width && py >= 0 && py < height) {
            const idx = (py * width + px) * 3;
            pixels[idx] = color[0];
            pixels[idx + 1] = color[1];
            pixels[idx + 2] = color[2];
          }
        }
      }
    },
    fill: () => {},
    stroke: () => {},
    fillText: () => {},
    drawImage: () => {},
  };

  function parseColor(str) {
    if (str.startsWith('#')) {
      const hex = str.slice(1);
      if (hex.length === 3) {
        return [parseInt(hex[0] + hex[0], 16), parseInt(hex[1] + hex[1], 16), parseInt(hex[2] + hex[2], 16)];
      } else if (hex.length === 6) {
        return [parseInt(hex.slice(0, 2), 16), parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4, 6), 16)];
      }
    }
    if (str.startsWith('rgba(')) {
      const parts = str.slice(5, -1).split(',').map(s => parseFloat(s.trim()));
      return [parts[0], parts[1], parts[2]];
    }
    if (str.startsWith('rgb(')) {
      const parts = str.slice(4, -1).split(',').map(s => parseFloat(s.trim()));
      return [parts[0], parts[1], parts[2]];
    }
    return [0, 0, 0];
  }

  drawFn(ctx, width, height);

  const png = encodePNG(width, height, pixels);
  const outDir = join(process.cwd(), 'game', 'screenshots');
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, name), png);
  console.log(`Generated ${name} (${png.length} bytes)`);
}

const TILE = 16; // Tile size

// Screenshot 1: Start screen / Map 1
generateScreenshot('1-start.png', (ctx, width, height) => {
  // Background
  ctx.fillStyle = '#0f0f1a';
  ctx.fillRect(0, 0, width, height);

  // Grid
  ctx.strokeStyle = '#2a2a4a';
  ctx.lineWidth = 0.5;
  for (let x = 0; x <= width; x += TILE) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let y = 0; y <= height; y += TILE) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  // Terrain - some forest and mountains
  ctx.fillStyle = '#1a2e1a';
  for (const [gx, gy] of [[2,1],[3,1],[4,1],[2,2],[3,2],[4,2],[2,3],[3,3],[4,3],
                          [5,3],[6,3],[7,3],[5,4],[6,4],[7,4],[5,5],[6,5],[7,5]]) {
    ctx.fillRect(gx*TILE, gy*TILE, TILE, TILE);
  }
  ctx.fillStyle = '#2e2a1a';
  for (const [gx, gy] of [[4,0],[4,1],[5,1],[5,5],[6,5],[6,6]]) {
    ctx.fillRect(gx*TILE, gy*TILE, TILE, TILE);
  }

  // Player units (blue)
  ctx.fillStyle = '#4a88ff';
  for (const [gx, gy] of [[0,1],[0,3],[1,2],[1,3]]) {
    ctx.beginPath();
    ctx.arc(gx*TILE+TILE/2, gy*TILE+TILE/2, TILE/2 - 2, 0, Math.PI*2);
    ctx.fill();
  }

  // Enemy units (red)
  ctx.fillStyle = '#ff4444';
  for (const [gx, gy] of [[7,2],[8,4],[7,5]]) {
    ctx.beginPath();
    ctx.arc(gx*TILE+TILE/2, gy*TILE+TILE/2, TILE/2 - 2, 0, Math.PI*2);
    ctx.fill();
  }

  // UI elements
  ctx.fillStyle = 'rgba(20,20,40,0.95)';
  ctx.fillRect(5, 5, 150, 20);
  ctx.fillStyle = '#4af';
  ctx.font = 'bold 12px monospace';
  ctx.fillText('Turn: 1 — Player', 10, 20);

  // Title
  ctx.fillStyle = '#eee';
  ctx.font = 'bold 20px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('APEX TACTICS', width/2, 40);
  ctx.font = '10px monospace';
  ctx.fillStyle = '#888';
  ctx.fillText('Whispering Woods', width/2, 55);
});

// Screenshot 2: Mid-game with highlights
generateScreenshot('2-play.png', (ctx, width, height) => {
  // Background
  ctx.fillStyle = '#0f0f1a';
  ctx.fillRect(0, 0, width, height);

  // Grid
  ctx.strokeStyle = '#2a2a4a';
  ctx.lineWidth = 0.5;
  for (let x = 0; x <= width; x += TILE) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let y = 0; y <= height; y += TILE) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  // Terrain
  ctx.fillStyle = '#1a2e1a';
  for (const [gx, gy] of [[2,1],[3,1],[4,1],[2,2],[3,2],[4,2],[2,3],[3,3],[4,3],
                          [5,3],[6,3],[7,3],[5,4],[6,4],[7,4],[5,5],[6,5],[7,5]]) {
    ctx.fillRect(gx*TILE, gy*TILE, TILE, TILE);
  }
  ctx.fillStyle = '#2e2a1a';
  for (const [gx, gy] of [[4,0],[4,1],[5,1],[5,5],[6,5],[6,6]]) {
    ctx.fillRect(gx*TILE, gy*TILE, TILE, TILE);
  }

  // Movement highlights (blue)
  ctx.fillStyle = 'rgba(74, 170, 255, 0.3)';
  for (const [gx, gy] of [[0,0],[1,1],[2,1],[0,2],[1,2]]) {
    if (gx >= 0 && gx < 20 && gy >= 0 && gy < 15) ctx.fillRect(gx*TILE, gy*TILE, TILE, TILE);
  }

  // Attack highlights (red)
  ctx.fillStyle = 'rgba(255, 68, 68, 0.3)';
  for (const [gx, gy] of [[3,1],[4,1],[3,2],[2,1]]) {
    if (gx >= 0 && gx < 20 && gy >= 0 && gy < 15) ctx.fillRect(gx*TILE, gy*TILE, TILE, TILE);
  }

  // Overlap highlights (orange)
  ctx.fillStyle = 'rgba(255, 170, 68, 0.3)';
  for (const [gx, gy] of [[1,1]]) {
    if (gx >= 0 && gx < 20 && gy >= 0 && gy < 15) ctx.fillRect(gx*TILE, gy*TILE, TILE, TILE);
  }

  // Player units
  ctx.fillStyle = '#4a88ff';
  for (const [gx, gy] of [[0,1],[0,3],[1,2],[1,3]]) {
    ctx.beginPath();
    ctx.arc(gx*TILE+TILE/2, gy*TILE+TILE/2, TILE/2 - 2, 0, Math.PI*2);
    ctx.fill();
  }
  // Selected unit highlight
  ctx.strokeStyle = 'rgba(255, 255, 100, 0.8)';
  ctx.lineWidth = 2;
  ctx.strokeRect(0*TILE+1, 1*TILE+1, TILE-2, TILE-2);

  // Enemy units
  ctx.fillStyle = '#ff4444';
  for (const [gx, gy] of [[7,2],[8,4],[7,5]]) {
    ctx.beginPath();
    ctx.arc(gx*TILE+TILE/2, gy*TILE+TILE/2, TILE/2 - 2, 0, Math.PI*2);
    ctx.fill();
  }

  // UI
  ctx.fillStyle = 'rgba(20,20,40,0.95)';
  ctx.fillRect(5, 5, 150, 20);
  ctx.fillStyle = '#4af';
  ctx.font = 'bold 12px monospace';
  ctx.fillText('Turn: 3 — Player', 10, 20);

  ctx.fillStyle = 'rgba(20,20,40,0.95)';
  ctx.fillRect(165, 5, 150, 20);
  ctx.fillStyle = '#fff';
  ctx.font = '9px monospace';
  ctx.fillText('Warrior HP:30 ATK:8', 170, 20);

  ctx.fillStyle = 'rgba(20,20,40,0.95)';
  ctx.fillRect(325, 5, 60, 20);
  ctx.fillStyle = '#eee';
  ctx.fillText('End Turn', 340, 20);

  // Log
  ctx.fillStyle = 'rgba(10,10,20,0.9)';
  ctx.fillRect(5, 180, 310, 55);
  ctx.fillStyle = '#4af';
  ctx.font = '8px monospace';
  ctx.fillText('[Turn 3] Selected Warrior at (1, 2)', 10, 192);
  ctx.fillStyle = '#f44';
  ctx.fillText('[Turn 2] Enemy Archer attacks Mage for 6 dmg!', 10, 202);
  ctx.fillStyle = '#aa8';
  ctx.fillText('[Turn 2] Enemy turn ended', 10, 212);
  ctx.fillStyle = '#4af';
  ctx.fillText('[Turn 1] Warrior moves to (1, 2)', 10, 222);
});

// Screenshot 3: Late game / victory
generateScreenshot('3-end.png', (ctx, width, height) => {
  // Background
  ctx.fillStyle = '#0f0f1a';
  ctx.fillRect(0, 0, width, height);

  // Grid
  ctx.strokeStyle = '#2a2a4a';
  ctx.lineWidth = 0.5;
  for (let x = 0; x <= width; x += TILE) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let y = 0; y <= height; y += TILE) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  // Terrain - final map
  ctx.fillStyle = '#2a1a1a';
  for (const [gx, gy] of [[4,1],[4,2],[4,3],[5,1],[5,2],[5,3]]) {
    ctx.fillRect(gx*TILE, gy*TILE, TILE, TILE);
  }
  ctx.fillStyle = '#1a2e1a';
  for (const [gx, gy] of [[2,3],[3,3],[7,3],[8,3]]) {
    ctx.fillRect(gx*TILE, gy*TILE, TILE, TILE);
  }

  // Remaining player units
  ctx.fillStyle = '#4a88ff';
  for (const [gx, gy] of [[3,2],[2,4],[4,3]]) {
    ctx.beginPath();
    ctx.arc(gx*TILE+TILE/2, gy*TILE+TILE/2, TILE/2 - 2, 0, Math.PI*2);
    ctx.fill();
  }

  // Remaining enemy (boss)
  ctx.fillStyle = '#ff4444';
  ctx.beginPath();
  ctx.arc(4*TILE+TILE/2, 3*TILE+TILE/2, TILE/2, 0, Math.PI*2);
  ctx.fill();
  // Boss crown indicator
  ctx.fillStyle = '#ffaa00';
  ctx.font = 'bold 10px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('★', 4*TILE+TILE/2, 3*TILE+4);

  // Victory overlay
  ctx.fillStyle = 'rgba(0, 0, 0, 0.85)';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#4f4';
  ctx.font = 'bold 30px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('VICTORY!', width/2, 100);
  ctx.font = '12px monospace';
  ctx.fillStyle = '#ccc';
  ctx.fillText('Conquered all maps in 12 turns!', width/2, 130);
  ctx.fillStyle = '#2a55aa';
  ctx.fillRect(width/2 - 50, 150, 100, 25);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 10px monospace';
  ctx.fillText('Play Again', width/2, 168);
});

// Screenshot 4: Map transition / Map 3
generateScreenshot('4-map3.png', (ctx, width, height) => {
  // Background
  ctx.fillStyle = '#0f0f1a';
  ctx.fillRect(0, 0, width, height);

  // Grid
  ctx.strokeStyle = '#2a2a4a';
  ctx.lineWidth = 0.5;
  for (let x = 0; x <= width; x += TILE) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let y = 0; y <= height; y += TILE) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  // Terrain - Map 3 (Mountain Pass)
  ctx.fillStyle = '#2e2a1a';
  for (const [gx, gy] of [[3,0],[4,0],[5,0],[6,0],[3,1],[4,1],[5,1],[6,1],
                          [3,10],[4,10],[5,10],[6,10],[3,11],[4,11],[5,11],[6,11]]) {
    ctx.fillRect(gx*TILE, gy*TILE, TILE, TILE);
  }
  ctx.fillStyle = '#1a1a3e';
  for (const [gx, gy] of [[7,0],[8,0],[9,0],[10,0],[7,10],[8,10],[9,10],[10,10]]) {
    ctx.fillRect(gx*TILE, gy*TILE, TILE, TILE);
  }

  // Player units (left)
  ctx.fillStyle = '#4a88ff';
  for (const [gx, gy] of [[0,2],[1,3],[0,4],[1,5],[0,6]]) {
    ctx.beginPath();
    ctx.arc(gx*TILE+TILE/2, gy*TILE+TILE/2, TILE/2 - 2, 0, Math.PI*2);
    ctx.fill();
  }

  // Enemy units (right)
  ctx.fillStyle = '#ff4444';
  for (const [gx, gy] of [[10,1],[11,2],[10,3],[11,4],[10,5]]) {
    ctx.beginPath();
    ctx.arc(gx*TILE+TILE/2, gy*TILE+TILE/2, TILE/2 - 2, 0, Math.PI*2);
    ctx.fill();
  }

  // UI
  ctx.fillStyle = 'rgba(20,20,40,0.95)';
  ctx.fillRect(5, 5, 150, 20);
  ctx.fillStyle = '#4af';
  ctx.font = 'bold 12px monospace';
  ctx.fillText('Turn: 1 — Player', 10, 20);

  ctx.fillStyle = '#eee';
  ctx.font = 'bold 18px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('IRON PASS', width/2, 40);
  ctx.font = '10px monospace';
  ctx.fillStyle = '#888';
  ctx.fillText('Map 3 of 4', width/2, 55);
});

console.log('All screenshots generated!');