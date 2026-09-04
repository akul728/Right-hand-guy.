import sharp from "sharp";
import { readFileSync, writeFileSync } from "node:fs";

const svg = readFileSync("public/icons/icon.svg");

// Maskable icons need the artwork inside the safe zone (80% of the canvas),
// otherwise Android crops the corners off.
const maskableSvg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#6366f1"/><stop offset="1" stop-color="#4338ca"/>
  </linearGradient></defs>
  <rect width="512" height="512" fill="url(#g)"/>
  <g transform="translate(256,256) scale(0.72) translate(-256,-256)">
    <path d="M150 150h212v40H150z" fill="#fff" opacity=".95"/>
    <path d="M150 236h150v40H150z" fill="#fff" opacity=".8"/>
    <path d="M150 322h96v40h-96z" fill="#fff" opacity=".65"/>
    <circle cx="356" cy="342" r="46" fill="none" stroke="#fff" stroke-width="20" opacity=".95"/>
    <path d="M356 316v28l18 12" stroke="#fff" stroke-width="16" stroke-linecap="round" fill="none"/>
  </g>
</svg>`);

await sharp(svg, { density: 384 }).resize(192, 192).png().toFile("public/icons/icon-192.png");
await sharp(svg, { density: 384 }).resize(512, 512).png().toFile("public/icons/icon-512.png");
await sharp(maskableSvg, { density: 384 }).resize(512, 512).png().toFile("public/icons/icon-maskable.png");
await sharp(svg, { density: 384 }).resize(180, 180).png().toFile("public/icons/apple-touch-icon.png");
await sharp(svg, { density: 384 }).resize(32, 32).png().toFile("public/favicon-32.png");
console.log("icons written");
