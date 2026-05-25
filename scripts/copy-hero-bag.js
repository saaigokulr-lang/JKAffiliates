const fs = require('fs');
const path = require('path');

const src = path.join(__dirname, '..', 'TheLandingPage-legacy', 'public', 'hero', 'Bag.jpg');
const destDir = path.join(__dirname, '..', 'public', 'hero');
const dest = path.join(destDir, 'Bag.jpg');

try {
  if (!fs.existsSync(src)) {
    console.error('Source image not found:', src);
    process.exit(2);
  }
  fs.mkdirSync(destDir, { recursive: true });
  fs.copyFileSync(src, dest);
  console.log('Copied bag image to', dest);
} catch (err) {
  console.error('Error copying image:', err);
  process.exit(1);
}
