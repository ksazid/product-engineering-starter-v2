import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { buildDesignPickerModel, renderDesignPicker } from '../src/design-selector.mjs';

try {
  const root=process.cwd();
  const args=process.argv.slice(2);
  if(args.some((arg,i)=>arg!=='--check' && !(arg==='--output' && args[i+1]) && args[i-1]!=='--output')) throw new Error('Usage: npm run design:pick -- [--output path.html] [--check]');
  const check=args.includes('--check');
  const outputIdx=args.indexOf('--output');
  const output=path.resolve(root,outputIdx>=0?args[outputIdx+1]:'design-picker-preview.html');
  if(path.extname(output)!=='.html') throw new Error('Output must be an HTML file');
  const read=name=>fs.readFileSync(path.resolve(root,name),'utf8');
  const model=buildDesignPickerModel({prd:read('product/PRD.md'),trd:read('product/TRD.md'),catalog:JSON.parse(read('design-picker/catalog.json'))});
  const template=read('design-picker/template.html');
  const html=renderDesignPicker(template,model);
  const client=template.match(/<script>\s*([\s\S]*?)<\/script>/)?.[1];
  if(!client || /\b(?:innerHTML|outerHTML)\b|document\.write\s*\(/.test(client)) throw new Error('Missing or unsafe picker client');
  const parsed=spawnSync(process.execPath,['--check','--input-type=commonjs'],{input:client,encoding:'utf8'});
  if(parsed.status!==0) throw new Error('Invalid picker JavaScript: '+parsed.stderr);
  if(!check) {
    // Refuse to overwrite files: a prior generated preview remains intact.
    fs.writeFileSync(output,html,{flag:'wx',mode:0o600});
    console.log('Open the local design picker: '+output);
  } else console.log('PES2 design picker check passed (no files written)');
} catch(error) {
  console.error('PES2 design picker blocked: '+error.message);
  process.exitCode=1;
}
