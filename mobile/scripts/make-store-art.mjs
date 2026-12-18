// Builds the Play Store feature graphic (1024 x 500) from the website logo.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const NAVY = "#0b1f3a";
const logoSvg = readFileSync(new URL("../../public/Logo/lifeinukmocks-logo-dark.svg", import.meta.url), "utf8");
const logo = await sharp(Buffer.from(logoSvg.replace('viewBox="0 0 3940 718"', 'viewBox="3 82 3937 722" width="1600" height="294"')))
  .resize({ width: 760 })
  .png()
  .toBuffer();
const logoMeta = await sharp(logo).metadata();

const text = Buffer.from(`<svg width="1024" height="140" xmlns="http://www.w3.org/2000/svg">
  <text x="512" y="70" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="64" fill="#ffffff">Know Britain. Pass the test.</text>
  <text x="512" y="118" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="26" fill="#b8c4d6">17 mock tests · Memory Tips · Works offline</text>
</svg>`);

await sharp({ create: { width: 1024, height: 500, channels: 4, background: NAVY } })
  .composite([
    { input: logo, left: Math.round((1024 - logoMeta.width) / 2), top: 70 },
    { input: text, left: 0, top: 270 },
  ])
  .png()
  .toFile(fileURLToPath(new URL("../store/feature-graphic.png", import.meta.url)));
console.log("Feature graphic written");
