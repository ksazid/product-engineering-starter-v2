import fs from 'node:fs';
import path from 'node:path';

const RULES=[
  {id:'identity-auth',severity:'high',match:/\b(auth|identity|oauth|openid|jwt|permission|rbac|authorization)\b/i},
  {id:'payments',severity:'high',match:/\b(payments?|billing|invoice|checkout|financial)\b/i},
  {id:'secrets',severity:'high',match:/(^|\/)(\.env|secrets?|credentials?|\.github\/workflows)(\/|\.|$)/i},
  {id:'database-migration',severity:'high',match:/\b(migrations?|schema|database)(\/|\.|$)/i},
  {id:'release-policy',severity:'high',match:/(^|\/)(release|certification|deployment|governance|gates)(\/|\.|$)/i},
  {id:'uploads-webhooks',severity:'medium',match:/\b(uploads?|webhooks?)\b/i},
  {id:'security-code',severity:'high',match:/\bsecurity\b/i}
];
const SECRET_CHECKS=[
  {id:'private-key',pattern:/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/},
  {id:'github-token',pattern:/\bgh[pousr]_[A-Za-z0-9_]{20,}\b/},
  {id:'openai-api-key',pattern:/\bsk-(?:proj-)?[A-Za-z0-9_-]{20,}\b/},
  {id:'credential-assignment',pattern:/["']?(?:password|client_secret|api[_-]?key)["']?\s*[:=]\s*["'][^"'$\s]{12,}["']/i}
];
export function normalizeChangedPath(input) {
  if(typeof input!=='string'||!input||input.includes('\0')||input.includes('\\')||path.posix.isAbsolute(input)||
    /^[a-zA-Z]:/.test(input))throw new Error('Changed path must be a relative repository path');
  const normalized=path.posix.normalize(input);
  if(normalized==='.'||normalized==='..'||normalized.startsWith('../'))throw new Error('Path traversal is forbidden');
  return normalized.replace(/^\.\//,'');
}
export function classifyChangedPaths(paths) {
  if(!Array.isArray(paths))throw new Error('Paths must be an array');
  const affected=new Set(),hits=[],seen=new Set();
  for(const p of paths){
    const value=normalizeChangedPath(p);
    if(seen.has(value))continue;seen.add(value);
    const reasons=RULES.filter(r=>r.match.test(value)).map(r=>r.id);
    if(reasons.length){affected.add(value);hits.push({path:value,reasons});}
  }
  return {level:affected.size?'targeted':'baseline',reviewRequired:affected.size>0,
    sensitivePaths:[...affected].sort(),findings:hits.sort((a,b)=>a.path.localeCompare(b.path)),
    requiredChecks:affected.size?['Secret scanning','Authorisation regression tests','Independent security review when justified','Protected-path governance approval']:['Baseline security checks'],
    externalScannerInvoked:false,approvalGranted:false};
}
export function scanText(content) {
  if(typeof content!=='string')throw new Error('Expected text');
  const findings=[];
  for(const rule of SECRET_CHECKS)if(rule.pattern.test(content))findings.push({id:rule.id,severity:'high'});
  return findings;
}
export function scanFiles(files,root=process.cwd()) {
  const findings=[];
  const base=fs.realpathSync(root);
  for(const item of files){
    const relative=normalizeChangedPath(item),candidate=path.resolve(base,relative);
    const real=fs.realpathSync(candidate);
    if(!real.startsWith(base+path.sep))throw new Error('Refusing to scan file outside repository');
    const stat=fs.statSync(real);
    if(!stat.isFile()||stat.size>1024*1024)throw new Error('Only regular files under 1 MiB may be scanned');
    const content=fs.readFileSync(real,'utf8');
    for(const issue of scanText(content))findings.push({path:relative,...issue});
  }
  return {ok:findings.length===0,findings,
    scannedFiles:files.length,secretValuesExposed:false,externalScannerInvoked:false};
}
