import { classifyChangedPaths,scanFiles } from '../src/security-review.mjs';
const [operation,...paths]=process.argv.slice(2);
try{
  if(!['classify','scan'].includes(operation))throw new Error('Usage: classify|scan [relative-file...]');
  if(operation==='scan'&&!paths.length)throw new Error('Provide at least one path to scan');
  const result=operation==='scan'?scanFiles(paths):classifyChangedPaths(paths);
  console.log(JSON.stringify(result,null,2));
  if(operation==='scan'&&!result.ok)process.exitCode=1;
}catch(error){console.error('Security review: '+error.message);process.exitCode=1;}
