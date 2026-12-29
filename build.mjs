// Turns the Blood code in game/ into arrows.wasm. Needs Blood and wasm-ld.
import { execFileSync } from 'node:child_process';
import { existsSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';

const attempt = (command, ...args) => {
  try {
    return execFileSync(command, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return '';
  }
};

const env = { ...process.env, PATH: `${homedir()}/.blood/bin:${process.env.PATH}` };
if (!env.BLOOD_WASM_LD && !attempt('which', 'wasm-ld')) {
  // Rust brings its own copy of wasm-ld.
  const host = attempt('rustc', '-vV').match(/host: (.+)/)?.[1];
  const linker = `${attempt('rustc', '--print', 'sysroot')}/lib/rustlib/${host}/bin/gcc-ld/wasm-ld`;
  if (!existsSync(linker)) throw new Error('wasm-ld is missing. Install lld (brew install lld) or Rust.');
  env.BLOOD_WASM_LD = linker;
}
const out = fileURLToPath(new URL('arrows.wasm', import.meta.url));
execFileSync('blood', ['build', 'arrows', '-o', out, '--emit', 'cdylib', '--target', 'wasm32-unknown-unknown'], {
  cwd: fileURLToPath(new URL('game/', import.meta.url)),
  env,
  stdio: 'inherit',
});
console.log(`arrows.wasm: ${Math.round(statSync(out).size / 1024)} KB`);
