import { copyFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';

const source = resolve('android/app/build/outputs/apk/debug/app-debug.apk');
const outputDir = resolve('release');
const destination = resolve(outputDir, 'Slixer-debug.apk');

await mkdir(outputDir, { recursive: true });
await copyFile(source, destination);
console.log(`Android APK ready: ${destination}`);
