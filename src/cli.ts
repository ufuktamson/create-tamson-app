#!/usr/bin/env node
import { main } from './main.ts';

let interrupted = false;
// Ctrl+C also reaches the child processes; this process waits for them and then cleans up.
process.on('SIGINT', () => {
  interrupted = true;
});

process.exitCode = await main({
  argv: process.argv.slice(2),
  cwd: process.cwd(),
  env: process.env,
  stdin: process.stdin,
  stdout: process.stdout,
  stderr: process.stderr,
  interactive: process.stdin.isTTY && process.stdout.isTTY,
  color: process.stdout.isTTY && process.env.NO_COLOR === undefined,
  nodeVersion: process.versions.node,
  interrupted: () => interrupted,
});
