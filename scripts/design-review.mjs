import fs from 'node:fs';
import { buildDesignPickerModel,reviewDesignProposal } from '../src/design-selector.mjs';
try {
  const [file,...rest]=process.argv.slice(2);
  if(!file||rest.length) throw new Error('Usage: npm run design:review -- path/to/pes2-design-proposal.json');
  if(fs.statSync(file).size>128*1024) throw new Error('Proposal exceeds metadata-only size limit');
  const read=name=>fs.readFileSync(name,'utf8');
  const model=buildDesignPickerModel({prd:read('product/PRD.md'),trd:read('product/TRD.md'),catalog:JSON.parse(read('design-picker/catalog.json'))});
  const result=reviewDesignProposal(JSON.parse(read(file)),model);
  console.log(JSON.stringify(result,null,2));
} catch(error) {
  console.error('PES2 design review blocked: '+error.message);
  process.exitCode=1;
}
