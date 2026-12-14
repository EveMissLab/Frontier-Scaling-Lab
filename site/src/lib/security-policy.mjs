// Deterministic lock and audit policy. This is not a general vulnerability scanner.
const levels = ['info','low','moderate','high','critical'];
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const sorted = value => JSON.stringify(Object.entries(value ?? {}).sort(([a],[b]) => a.localeCompare(b)));
const stable = /^\d+\.\d+\.\d+$/;
const registry = 'registry.npmjs.org';
const sri = /^sha512-[A-Za-z0-9+/]+={0,2}$/;

export function validateLock(pkg, lock) {
  if (!record(pkg) || !record(lock) || lock.lockfileVersion !== 3 || !record(lock.packages) || !record(lock.packages[''])) throw Error('Expected package-lock v3');
  const root = lock.packages[''];
  if (pkg.name !== lock.name || pkg.name !== root.name || pkg.version !== lock.version || pkg.version !== root.version) throw Error('Root package identity mismatch');
  if (sorted(pkg.engines) !== sorted(root.engines)) throw Error('Engine mismatch');
  const categories = ['dependencies','devDependencies','optionalDependencies','peerDependencies'];
  for (const category of categories) {
    if (sorted(pkg[category]) !== sorted(root[category])) throw Error('Root dependency mismatch: '+category);
    for (const [name, version] of Object.entries(pkg[category] ?? {})) {
      if (typeof version !== 'string' || !stable.test(version)) throw Error('Direct dependency must be exactly pinned: '+name);
      if (lock.packages['node_modules/'+name]?.version !== version) throw Error('Locked direct version mismatch: '+name);
    }
  }
  const entries = Object.entries(lock.packages).filter(([path])=>path!=='');
  function checkOrigin(path, entry) {
    if (entry.link || typeof entry.version !== 'string' || !path.startsWith('node_modules/') || path.split('/').includes('..')) throw Error('Invalid dependency entry: '+path);
    if (entry.inBundle === true) {
      const idx = path.lastIndexOf('/node_modules/');
      if (idx < 0) throw Error('Bundled dependency without parent: '+path);
      const parent = path.slice(0,idx);
      const containing = lock.packages[parent];
      if (!record(containing)) throw Error('Missing bundled parent: '+path);
      checkOrigin(parent, containing);
      if (entry.resolved !== undefined || entry.integrity !== undefined) {
        if (typeof entry.resolved !== 'string' || !sri.test(entry.integrity ?? '')) throw Error('Invalid bundled integrity fields: '+path);
        const u = new URL(entry.resolved);
        if (u.origin !== 'https://'+registry || u.username || u.password || u.search || u.hash) throw Error('Untrusted bundled origin: '+path);
      }
      return;
    }
    if (typeof entry.resolved !== 'string' || !sri.test(entry.integrity ?? '')) throw Error('Missing trusted integrity: '+path);
    const u = new URL(entry.resolved);
    if (u.origin !== 'https://'+registry || u.username || u.password || u.search || u.hash) throw Error('Untrusted registry origin: '+path);
  }
  for (const [path, entry] of entries) {
    if (!record(entry)) throw Error('Invalid lock entry: '+path);
    checkOrigin(path, entry);
  }
  return { packages: entries.length, direct_dependencies: Object.keys(pkg.dependencies ?? {}).length, bundled: entries.filter(([,v])=>v.inBundle===true).length };
}

export function assessAudit(report, exitCode, { release = false } = {}) {
  if (!record(report) || report.error || report.auditReportVersion !== 2 || !record(report.vulnerabilities) || !record(report.metadata?.vulnerabilities)) throw Error('Audit response missing, malformed or unavailable');
  const counts = report.metadata.vulnerabilities;
  for (const level of [...levels,'total']) if (!Number.isSafeInteger(counts[level]) || counts[level] < 0) throw Error('Invalid severity count: '+level);
  const observed = Object.fromEntries(levels.map(level=>[level,0]));
  for (const [name, value] of Object.entries(report.vulnerabilities)) {
    if (!record(value) || value.name !== name || !levels.includes(value.severity) || !Array.isArray(value.via)) throw Error('Invalid vulnerability record: '+name);
    observed[value.severity]++;
  }
  for (const level of levels) if (observed[level] !== counts[level]) throw Error('Audit count mismatch: '+level);
  if (levels.reduce((n,k)=>n+counts[k],0) !== counts.total) throw Error('Invalid audit total');
  const blocked = exitCode !== 0 || counts.high > 0 || counts.critical > 0 || (release && counts.total > 0);
  return {
    status: blocked ? 'BLOCKED' : counts.total > 0 ? 'PASS_WITH_RESIDUAL' : 'PASS',
    policy: release ? 'release_zero_known' : 'preview_no_high_or_critical',
    counts: Object.fromEntries([...levels,'total'].map(k=>[k,counts[k]])),
    dependency_release_gate: exitCode === 0 && counts.total === 0 ? 'PASS' : 'BLOCKED',
    packages: Object.values(report.vulnerabilities).map(v=>({name:v.name,severity:v.severity,range:v.range,is_direct:v.isDirect,advisories:v.via.filter(x=>record(x)).map(x=>({title:x.title,url:x.url,severity:x.severity,range:x.range})),transitive_causes:v.via.filter(x=>typeof x==='string')})),
  };
}
