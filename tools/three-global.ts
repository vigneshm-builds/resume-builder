import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { build, type Plugin } from 'vite';

/** Downloaded portfolios must open from a folder, where browsers block modules. This makes three.js one plain script. */
export function threeGlobal(): Plugin {
  let root = '';
  return {
    name: 'three-global',
    configResolved(c) { root = c.root; },
    async buildStart() {
      const out = resolve(root, 'public/portfolio/three.js'), version = (JSON.parse(readFileSync(resolve(root, 'node_modules/three/package.json'), 'utf8')) as { version: string }).version;
      const head = `/*! three.js ${version}, https://threejs.org, MIT License, Copyright 2010-2026 three.js authors */\n`;
      if (existsSync(out) && readFileSync(out, 'utf8').startsWith(head)) return;
      const made = await build({
        root, configFile: false, publicDir: false, logLevel: 'warn',
        build: { write: false, copyPublicDir: false, lib: { entry: resolve(root, 'node_modules/three/build/three.module.js'), name: 'THREE', formats: ['iife'], fileName: () => 'three.js' } },
      });
      const first = (Array.isArray(made) ? made[0] : made) as { output: { type: string; code?: string }[] };
      mkdirSync(dirname(out), { recursive: true });
      writeFileSync(out, head + first.output.find(f => f.type === 'chunk')!.code);
    },
  };
}
