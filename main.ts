// Whitespace Squeezer: collapse space/tab runs to one space, trim each line,
// keep every LF and every other byte exactly (only 0x20/0x09 are blanks,
// only 0x0A ends a line; UTF-8 bytes are all > 0x20, so byte-wise is exact).
// In place: output is never longer than input, so compaction reuses the
// buffer. State: 0 = line start, 1 = in text, 2 = blank run after text
// (emit one space only if more text follows on the same line).
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const name = readdirSync(inDir)[0];
const buf = readFileSync(inDir + '/' + name);
const n = buf.length;
let w = 0;
let s = 0;

// Large sparse files (long words/lines) copy text runs in bulk instead of
// testing every byte; dense files take the tight state loop. The sample
// only chooses the path, never the answer.
let sparse = false;
let chunk = false;
if (n > 262144) {
  let blanks = 0;
  for (let i = 0; i < 32768; i++) {
    const c = buf[i];
    if (c === 32 || c === 9 || c === 10) blanks++;
  }
  sparse = blanks < 3277; // under ~10% blanks+LF in the sample
  chunk = blanks < 164 && buf.indexOf(9) < 0; // very sparse, and no tabs
}

if (chunk) {
  // No tabs anywhere: text runs end at the next space or LF (memchr).
  let r = 0;
  while (r < n) {
    const c = buf[r];
    if (c === 32) {
      if (s === 1) s = 2;
      r++;
    } else if (c === 10) {
      s = 0;
      buf[w++] = 10;
      r++;
    } else {
      let end = buf.indexOf(32, r);
      const lf = buf.indexOf(10, r);
      if (end < 0 || (lf >= 0 && lf < end)) end = lf;
      if (end < 0) end = n;
      if (s === 2) buf[w++] = 32;
      s = 1;
      if (w !== r) buf.copy(buf, w, r, end);
      w += end - r;
      r = end;
    }
  }
} else if (sparse) {
  let r = 0;
  while (r < n) {
    const c = buf[r];
    if (c > 32 || (c < 32 && c !== 9 && c !== 10)) {
      if (s === 2) buf[w++] = 32;
      s = 1;
      while (r < n) {
        const d = buf[r];
        if (d === 32 || d === 9 || d === 10) break;
        buf[w++] = d;
        r++;
      }
    } else if (c === 10) {
      s = 0;
      buf[w++] = 10;
      r++;
    } else {
      if (s === 1) s = 2;
      while (r < n && (buf[r] === 32 || buf[r] === 9)) r++;
    }
  }
} else {
  for (let r = 0; r < n; r++) {
    const c = buf[r];
    if (c > 32) {
      if (s === 2) buf[w++] = 32;
      s = 1;
      buf[w++] = c;
    } else if (c === 10) {
      s = 0;
      buf[w++] = 10;
    } else if (c === 32 || c === 9) {
      if (s === 1) s = 2;
    } else {
      // Other control bytes are ordinary text.
      if (s === 2) buf[w++] = 32;
      s = 1;
      buf[w++] = c;
    }
  }
}

writeFileSync(outDir + '/' + name.slice(0, -3) + '.out', buf.subarray(0, w));
