#!/usr/bin/env node
// Checks that every native library in an Android APK works on devices
// with 16 KB memory pages: each ELF LOAD segment aligned to 16 KB or
// more, and each uncompressed library stored at a 16 KB offset in the
// zip. Google Play requires both for apps targeting API 35 or later.
//
//   node scripts/check-android-16k.mjs path/to/app.apk
//
// Exits 1 and lists the libraries that fail.
import { readFileSync } from "node:fs";
import { inflateRawSync } from "node:zlib";

const PAGE = 16384;
const PT_LOAD = 1;

function entries(zip) {
  let eocd = zip.length - 22;
  while (eocd >= 0 && zip.readUInt32LE(eocd) !== 0x06054b50) eocd -= 1;
  if (eocd < 0) throw new Error("not a zip file");
  const count = zip.readUInt16LE(eocd + 10);
  let at = zip.readUInt32LE(eocd + 16);
  const out = [];
  for (let i = 0; i < count; i += 1) {
    const method = zip.readUInt16LE(at + 10);
    const size = zip.readUInt32LE(at + 20);
    const nameLen = zip.readUInt16LE(at + 28);
    const extraLen = zip.readUInt16LE(at + 30);
    const commentLen = zip.readUInt16LE(at + 32);
    const local = zip.readUInt32LE(at + 42);
    const name = zip.toString("utf8", at + 46, at + 46 + nameLen);
    const dataStart = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28);
    out.push({ name, method, size, dataStart });
    at += 46 + nameLen + extraLen + commentLen;
  }
  return out;
}

function loadAlignments(elf) {
  if (elf.readUInt32BE(0) !== 0x7f454c46) throw new Error("not an ELF file");
  const is64 = elf[4] === 2;
  const phoff = is64 ? Number(elf.readBigUInt64LE(0x20)) : elf.readUInt32LE(0x1c);
  const phentsize = elf.readUInt16LE(is64 ? 0x36 : 0x2a);
  const phnum = elf.readUInt16LE(is64 ? 0x38 : 0x2c);
  const aligns = [];
  for (let i = 0; i < phnum; i += 1) {
    const ph = phoff + i * phentsize;
    if (elf.readUInt32LE(ph) !== PT_LOAD) continue;
    aligns.push(is64 ? Number(elf.readBigUInt64LE(ph + 0x30)) : elf.readUInt32LE(ph + 0x1c));
  }
  return aligns;
}

const apkPath = process.argv[2];
if (!apkPath) {
  console.error("usage: node scripts/check-android-16k.mjs <apk>");
  process.exit(2);
}
const zip = readFileSync(apkPath);
const failures = [];
let checked = 0;
for (const entry of entries(zip)) {
  if (!/^lib\/[^/]+\/[^/]+\.so$/.test(entry.name)) continue;
  checked += 1;
  const raw = zip.subarray(entry.dataStart, entry.dataStart + entry.size);
  const elf = entry.method === 0 ? raw : inflateRawSync(raw);
  const small = loadAlignments(elf).filter((a) => a < PAGE);
  if (small.length > 0) {
    failures.push(`${entry.name}: LOAD segment aligned to 0x${Math.min(...small).toString(16)}, needs 0x4000`);
  }
  if (entry.method === 0 && entry.dataStart % PAGE !== 0) {
    failures.push(`${entry.name}: stored at zip offset ${entry.dataStart}, not a multiple of ${PAGE}`);
  }
}
if (checked === 0) {
  console.error(`${apkPath}: no native libraries found`);
  process.exit(1);
}
if (failures.length > 0) {
  console.error(`${apkPath}: ${failures.length} problem(s) for 16 KB page devices:`);
  for (const failure of failures) console.error(`  ${failure}`);
  process.exit(1);
}
console.log(`${apkPath}: ${checked} native libraries ready for 16 KB pages`);
