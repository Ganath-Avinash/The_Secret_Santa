// One command for local work: starts the API stand-in (:3001) and Vite (:5173), and stops both together.
import { spawn } from 'node:child_process';

const run = (cmd, args) => spawn(cmd, args, { stdio: 'inherit', shell: process.platform === 'win32' });
const kids = [run('node', ['--env-file=.env.local', 'scripts/dev-api.mjs']), run('npx', ['vite'])];
const stop = () => kids.forEach((k) => k.kill());
kids.forEach((k) => k.on('exit', stop));
process.on('SIGINT', stop);
