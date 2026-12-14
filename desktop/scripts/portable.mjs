// Builds the portable app from what `dist` built: on Linux an AppImage marked `portable`, on Windows
// one .exe that runs without installing (src/portable.ts). Into its own folder, so the installers'
// update files (latest*.yml) stay those of the installers.
import { spawnSync } from 'node:child_process';

const target = { linux: ['--linux', 'AppImage'], win32: ['--win', 'portable'] }[process.platform];
if (!target) {
  console.log('No portable build on this system.');
  process.exit(0);
}
const result = spawnSync(
  'pnpm',
  [
    'exec',
    'electron-builder',
    '--publish',
    'never',
    ...target,
    '--config.extraMetadata.portable=true',
    '--config.directories.output=dist-portable',
    '--config.artifactName=Crewstead-${version}-${os}-${arch}-portable.${ext}',
  ],
  { stdio: 'inherit', shell: process.platform === 'win32' },
);
process.exit(result.status ?? 1);
