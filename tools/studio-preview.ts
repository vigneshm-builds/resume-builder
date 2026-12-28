type Manifest = {
  scripts?: Record<string, string>;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
};

export async function studioPreview(
  manifest: Manifest,
  packagesInstalled: boolean,
  canServeIndex: () => Promise<boolean>,
  findBuild: () => Promise<string | undefined>,
) {
  const script = ['dev', 'start', 'develop', 'serve'].find(name => manifest.scripts?.[name]);
  const needsPackages = Object.keys(manifest.dependencies ?? {}).length || Object.keys(manifest.devDependencies ?? {}).length;
  if (script && (!needsPackages || packagesInstalled)) return { kind: 'live', script } as const;
  if (!script && await canServeIndex()) return { kind: 'plain' } as const;
  const reason = script ? 'This project’s packages are not installed.' : 'This project has no script to start its website.';
  const build = await findBuild();
  if (build) return { kind: 'still', build, reason } as const;
  return { kind: script ? 'missing-packages' : 'no-script', reason } as const;
}
