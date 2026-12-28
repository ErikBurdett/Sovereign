import sharp from 'sharp'
for (const [name, quality] of [
  ['day', 90],
  ['night', 87],
])
  await sharp('.local-data/' + name + '.jpg')
    .resize(8192)
    .jpeg({ quality, mozjpeg: true })
    .toFile('assets/' + name + '.jpg')
