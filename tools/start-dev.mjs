#!/usr/bin/env node
import { execSync, spawn } from 'node:child_process';
import fs from 'node:fs';

if (fs.existsSync('.env')) {
  const envFile = fs.readFileSync('.env', 'utf8');
  envFile.split('\n').forEach((line) => {
    const [key, value] = line.split('=');
    if (key && value) {
      process.env[key] = value;
    }
  });
}

const foundryPath = process.env.FOUNDRY_APPLICATION_PATH;
const dataPath = process.env.FOUNDRY_DATA_PATH;

if (!foundryPath || !dataPath) {
  throw 'Could not find Foundry application and/or data path';
}

execSync('node tools/build.mjs --dev', { stdio: 'inherit' });

const args = [
  'pnpm run dev:code',
  'pnpm run dev:css',
  'pnpm run dev:static',
  `pnpm exec wait-on file:./public/honor-and-intrigue.mjs file:./public/css/honor-and-intrigue.css && node "${foundryPath}" --dataPath="${dataPath}" --hotReload --noupnp --world="hidev"`,
];

spawn(
  `pnpm exec concurrently -n "code,css,static,fvtt" -c "blue,magenta,green,yellow" ${args.map((arg) => `"${arg}"`).join(' ')}`,
  {
    cwd: process.cwd(),
    shell: true,
    stdio: 'inherit',
  },
);
