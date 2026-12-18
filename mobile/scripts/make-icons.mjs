// Builds the Android launcher icons and splash screens from the website logo.
// Run with `node scripts/make-icons.mjs` after the logo changes.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const NAVY = "#0b1f3a";
const res = new URL("../android/app/src/main/res/", import.meta.url);
const logo = readFileSync(new URL("../../public/Logo/lifeinukmocks-logo-dark.svg", import.meta.url), "utf8");

// The crest is the square at the left of the wide logo. These are its real
// edges: the logo file's own viewBox cuts off the bottom of the crest.
const crestSvg = logo.replace('viewBox="0 0 3940 718"', 'viewBox="3 82 722 722" width="1024" height="1024"');
if (crestSvg === logo) throw new Error("Logo viewBox changed - update the crop");

/** A square canvas with the crest centred at `scale` of its width. */
async function art(width, height, crestSize, background) {
  const crest = await sharp(Buffer.from(crestSvg)).resize(Math.round(crestSize)).png().toBuffer();
  return sharp({
    create: { width, height, channels: 4, background: background ?? { r: 0, g: 0, b: 0, alpha: 0 } },
  })
    .composite([{ input: crest, gravity: "centre" }])
    .png();
}

// Launcher icons. Adaptive foreground is 108dp, of which the middle 66dp is safe.
for (const [density, factor] of Object.entries({ mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 })) {
  const dir = new URL(`mipmap-${density}/`, res);
  const fg = Math.round(108 * factor);
  const legacy = Math.round(48 * factor);
  await (await art(fg, fg, fg * 0.56)).toFile(fileURLToPath(new URL("ic_launcher_foreground.png", dir)));
  await (await art(legacy, legacy, legacy * 0.82, NAVY)).toFile(fileURLToPath(new URL("ic_launcher.png", dir)));
  const circle = Buffer.from(`<svg width="${legacy}" height="${legacy}"><circle cx="${legacy / 2}" cy="${legacy / 2}" r="${legacy / 2}"/></svg>`);
  const square = await (await art(legacy, legacy, legacy * 0.76, NAVY)).toBuffer();
  await sharp(square)
    .composite([{ input: circle, blend: "dest-in" }])
    .toFile(fileURLToPath(new URL("ic_launcher_round.png", dir)));
}

writeFileSync(
  new URL("values/ic_launcher_background.xml", res),
  `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">${NAVY}</color>\n</resources>\n`
);

// Splash screens: same sizes as the ones Capacitor created.
for (const dir of readdirSync(res).filter((d) => d.startsWith("drawable"))) {
  const file = new URL(`${dir}/splash.png`, res);
  if (!existsSync(file)) continue;
  const { width, height } = await sharp(readFileSync(file)).metadata();
  await (await art(width, height, Math.min(width, height) * 0.34, NAVY)).toFile(fileURLToPath(file));
}

// Notification icon: Android draws it as a flat white shape, so the crest's light
// details become opaque and its dark navy disc becomes see-through.
for (const [density, factor] of Object.entries({ mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 })) {
  const size = Math.round(24 * factor);
  const { data, info } = await sharp(Buffer.from(crestSvg))
    .resize(size, size)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 4) {
    const luminance = (data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114) / 255;
    const alpha = Math.min(1, Math.max(0, (luminance - 0.15) / 0.5)) * (data[i + 3] / 255);
    data[i] = data[i + 1] = data[i + 2] = 255;
    data[i + 3] = Math.round(alpha * 255);
  }
  const dir = new URL(`drawable-${density}/`, res);
  mkdirSync(dir, { recursive: true });
  await sharp(data, { raw: info }).png().toFile(fileURLToPath(new URL("ic_stat_icon.png", dir)));
}

// A large copy for the Play Store listing.
await (await art(512, 512, 512 * 0.8, NAVY)).toFile(fileURLToPath(new URL("../store-icon.png", import.meta.url)));
console.log("Icons and splash screens written");
