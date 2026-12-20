import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
process.chdir(root);
const version = JSON.parse(readFileSync('package.json', 'utf8')).version;
const task = process.argv[2] ?? 'prepare';
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const xcodeProject = 'ios/App/App.xcodeproj';

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { stdio: 'inherit', ...options });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(command + ' exited with ' + (result.status ?? result.signal));
}

try {
  if (!['prepare', 'android', 'ios', 'ios-open', 'all'].includes(task) || process.argv.length > 3) {
    throw new Error('Usage: npm run mobile -- [prepare|android|ios|ios-open|all]');
  }
  const ios = ['ios', 'ios-open', 'all'].includes(task);
  const android = ['android', 'all'].includes(task);
  if (ios) {
    const xcode = process.platform === 'darwin' && spawnSync('xcodebuild', ['-showsdks'], { encoding: 'utf8' });
    if (!xcode || xcode.status !== 0 || !xcode.stdout.includes('iphonesimulator')) {
      throw new Error('Install full Xcode, run it once and select it as the active developer directory. Command Line Tools alone are not enough.');
    }
  }
  if (android) {
    const java = spawnSync('java', ['-version'], { encoding: 'utf8' });
    if (java.status !== 0) throw new Error('Install JDK 21 and select it via JAVA_HOME/PATH.');
    const sdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT ||
      (process.platform === 'darwin' ? resolve(process.env.HOME, 'Library/Android/sdk') : '');
    if (!sdk || !existsSync(resolve(sdk, 'platforms/android-36'))) {
      throw new Error('Install Android SDK Platform 36 in Android Studio and set ANDROID_HOME.');
    }
    process.env.ANDROID_HOME = sdk;
  }

  run(npm, ['run', 'version:check']);
  run(npm, ['run', 'typecheck']);
  run(npm, ['exec', '--', 'vite', 'build', '--mode', 'native']);
  const output = resolve('mobile-output');
  if (android || task === 'ios' || task === 'all') mkdirSync(output, { recursive: true });
  const platforms = task === 'prepare' ? [undefined] : task === 'all' ? ['android', 'ios'] : [android ? 'android' : 'ios'];
  for (const platform of platforms) run(npm, ['exec', '--', 'cap', 'sync', ...(platform ? [platform] : [])]);
  if (task === 'ios-open') run(npm, ['exec', '--', 'cap', 'open', 'ios']);
  if (['ios', 'all'].includes(task)) {
    const derived = resolve(output, 'ios-derived');
    run('xcodebuild', ['-project', xcodeProject, '-scheme', 'App', '-configuration', 'Debug',
      '-destination', 'generic/platform=iOS Simulator', '-derivedDataPath', derived,
      'CODE_SIGNING_ALLOWED=NO', 'MARKETING_VERSION=' + version, 'build']);
    const app = resolve(derived, 'Build/Products/Debug-iphonesimulator/App.app');
    if (!existsSync(resolve(app, 'Info.plist'))) throw new Error('Simulator App.app not found');
    console.log('iOS simulator app: ' + app + ' (not installable on a physical iPhone)');
  }
  if (android) {
    const gradle = process.platform === 'win32' ? 'gradlew.bat' : './gradlew';
    run(gradle, [':app:assembleDebug', '--no-daemon'], { cwd: 'android' });
    const apk = resolve(output, 'load-out-v' + version + '-debug.apk');
    cpSync('android/app/build/outputs/apk/debug/app-debug.apk', apk);
    console.log('Android test APK: ' + apk);
  }
  if (task === 'prepare') console.log('Both mobile projects are ready. No signing, compilation or upload was performed.');
} catch (error) {
  console.error('Mobile build: ' + error.message);
  process.exitCode = 1;
}
