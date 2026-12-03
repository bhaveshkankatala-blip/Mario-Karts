import { execSync } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const clientDir = path.join(rootDir, 'client');
const serverDir = path.join(rootDir, 'server');

// Clean inherited npm & NODE_ENV=production vars so devDependencies (vite, typescript, @types/*)
// always install cleanly into client/node_modules and server/node_modules on Render.
const cleanEnv = { ...process.env };
delete cleanEnv.NODE_ENV;
delete cleanEnv.npm_config_production;
delete cleanEnv.npm_config_omit;
delete cleanEnv.npm_config_local_prefix;
delete cleanEnv.npm_config_prefix;
delete cleanEnv.npm_package_json;
delete cleanEnv.NPM_CONFIG_PRODUCTION;

function run(cmd, cwd) {
  const rel = path.relative(rootDir, cwd) || '.';
  console.log(`\n[render-build] (${rel}) $ ${cmd}`);
  execSync(cmd, { cwd, env: cleanEnv, stdio: 'inherit' });
}

run('npm install --include=dev', rootDir);
run('npm install --include=dev', clientDir);
run('npm install --include=dev', serverDir);

const requiredPaths = [
  path.join(clientDir, 'node_modules', 'react'),
  path.join(clientDir, 'node_modules', '@types', 'react'),
  path.join(clientDir, 'node_modules', 'three'),
  path.join(clientDir, 'node_modules', '@types', 'three'),
  path.join(clientDir, 'node_modules', 'lucide-react'),
  path.join(clientDir, 'node_modules', 'vite'),
  path.join(serverDir, 'node_modules', 'express'),
  path.join(serverDir, 'node_modules', 'socket.io'),
];

for (const p of requiredPaths) {
  if (!fs.existsSync(p)) {
    throw new Error(`[render-build] Missing required dependency after install: ${p}`);
  }
}

run('npm run build', clientDir);
run('npm run build', serverDir);

console.log('\n[render-build] Build complete: client/dist and server/dist are ready!');
