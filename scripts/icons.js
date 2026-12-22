import sharp from "sharp";
for (const size of [192, 512])
  await sharp(
    Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="512" height="512"><rect width="64" height="64" rx="14" fill="#007968"/><path d="M8 33H21L29 11L37 52L44 33H56" fill="none" stroke="white" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    ),
  )
    .resize(size)
    .png()
    .toFile("apps/web/public/icon-" + size + ".png");
