'use strict';
/* Version consistency check (CI + local): manifest, app.js, native
   bridge, build.sh, package.json and releases/version.json must all
   agree, and version.json apkSize must match the built APK when one
   is present. Catches the "app bumped, version.json stale" class. */
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
let fail = 0;
const ok = (c, name) => { console.log((c ? 'ok   ' : 'FAIL ') + name); if (!c) fail++; };

const manifest = read('app/src/main/AndroidManifest.xml');
const code = +(manifest.match(/versionCode="(\d+)"/) || [])[1];
const name = (manifest.match(/versionName="([^"]+)"/) || [])[1];
ok(code > 0 && !!name, 'manifest versionCode/versionName present: ' + code + '/' + name);

const app = read('app/src/main/assets/www/app.js');
ok(app.includes('APP_VERSION_CODE=' + code) && app.includes("APP_VERSION='" + name + "'"),
   'app.js APP_VERSION_CODE/APP_VERSION match manifest');
ok(app.includes('检查更新 v' + name), 'parents update card shows v' + name);

const java = read('app/src/main/java/com/littlepanda/chinese/MainActivity.java');
ok(java.includes('return "' + name + '"'), 'native bridge version() matches');

const build = read('build.sh');
ok(build.includes('little-panda-chinese-v' + name + '.apk'), 'build.sh APK name matches');

const pkg = JSON.parse(read('package.json'));
ok(pkg.version === name + '.0' || pkg.version === name, 'package.json version matches');

const v = JSON.parse(read('releases/version.json'));
ok(v.versionCode === code, 'version.json versionCode matches (' + v.versionCode + ')');
ok(v.versionName === name, 'version.json versionName matches (' + v.versionName + ')');
ok(v.apkFile === 'little-panda-chinese.apk', 'version.json apkFile fixed name');
ok(v.apkUrl === 'https://github.com/sddxac/little-panda-chinese/releases/download/v' +
     name + '/little-panda-chinese.apk', 'version.json apkUrl is the v' + name + ' GitHub asset');
ok(v.apkUrlGitee === 'https://gitee.com/sddxac/little-panda-chinese/releases/download/v' +
     name + '/little-panda-chinese.apk', 'version.json apkUrlGitee is the v' + name + ' Gitee asset');
ok(Number.isInteger(v.apkSize) && v.apkSize > 1000000, 'version.json apkSize sane: ' + v.apkSize);
ok(!!v.notesEn && !!v.notesZh, 'version.json bilingual notes present');

const apk = path.join(root, 'build', 'little-panda-chinese-v' + name + '.apk');
if (fs.existsSync(apk)) {
  const size = fs.statSync(apk).size;
  ok(size === v.apkSize, 'version.json apkSize matches built APK (' + size + ')');
} else {
  console.log('note no built APK present; apkSize not compared to a file');
}
console.log(fail ? 'VERSION CHECK FAILED' : 'VERSION CHECK OK');
process.exit(fail ? 1 : 0);
