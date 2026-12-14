import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const distDir = path.join(root, 'dist');

function assertFile(relPath, label) {
  const full = path.join(root, relPath);
  if (!fs.existsSync(full)) {
    throw new Error(`Відсутній обов’язковий файл (${label}): ${relPath}`);
  }
}

console.log('=== Перевірка релізу для GitHub Pages (DVDmagicLAB/7class-grosv) ===');

assertFile('dist/index.html', 'HTML-точка входу');
assertFile('dist/.nojekyll', 'маркер .nojekyll');
assertFile('.github/workflows/deploy-pages.yml', 'GitHub Actions YAML');
assertFile('firebase-applet-config.json', 'конфігурація Firebase');

const indexHtml = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
if (!indexHtml.includes('./assets/')) {
  throw new Error('У dist/index.html не знайдено відносних шляхів ./assets/ (перевірте VITE_BASE_PATH=./).');
}

const requiredImages = [
  'hero_civic_compass_1797283508698.jpg',
  'lesson_identity_spaces_1797272142104.jpg',
  'lesson_dignity_rights_1797272143351.jpg',
  'lesson_child_rights_1797272142853.jpg',
  'lesson_power_separation_1797272143422.jpg',
  'lesson_democracy_citizenship_1797272145110.jpg',
];

for (const img of requiredImages) {
  assertFile(`dist/src/assets/images/${img}`, `зображення ${img}`);
}

const fbConfig = JSON.parse(fs.readFileSync(path.join(root, 'firebase-applet-config.json'), 'utf8'));
if (!fbConfig.projectId || !fbConfig.firestoreDatabaseId || !fbConfig.oAuthClientId) {
  throw new Error('У firebase-applet-config.json бракує projectId, firestoreDatabaseId або oAuthClientId.');
}

console.log('✓ dist/index.html використовує відносні шляхи ./assets/');
console.log('✓ dist/.nojekyll наявний');
console.log(`✓ Усі ${requiredImages.length} ілюстрацій скопійовано в dist/src/assets/images/`);
console.log(`✓ Firebase проєкт: ${fbConfig.projectId} (БД: ${fbConfig.firestoreDatabaseId})`);
console.log('');
console.log('Майбутня адреса сайту: https://dvdmagiclab.github.io/7class-grosv/');
console.log('1) GitHub Pages Settings: https://github.com/DVDmagicLAB/7class-grosv/settings/pages');
console.log('2) Firebase Authorized domains: https://console.firebase.google.com/project/gen-lang-client-0159348871/authentication/settings  -> додати: dvdmagiclab.github.io');
console.log('3) Google Cloud OAuth Origins:  https://console.cloud.google.com/apis/credentials?project=gen-lang-client-0159348871  -> додати: https://dvdmagiclab.github.io');
