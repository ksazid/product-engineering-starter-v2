import { buildKnowledgeManifest,exportKnowledge,probeOptionalCommand } from '../src/knowledge-export.mjs';
const mode=process.argv[2]??'preview';
try {
  let result;
  if(mode==='preview')result=buildKnowledgeManifest(process.cwd());
  else if(mode==='export')result=exportKnowledge(process.cwd());
  else if(mode==='memory-doctor')result=probeOptionalCommand('mempalace');
  else if(mode==='context-preview')result={mode:'preview',willModify:false,
    reason:'Automatic compression of approved product documents and governance contracts is prohibited.',
    eligible:['Routine summaries, CI triage, issue reports'],protected:['PRD/TRD','ADRs','source code','tests','security findings','release evidence']};
  else throw new Error('Usage: preview|export|memory-doctor|context-preview');
  console.log(JSON.stringify(result,null,2));
}catch(error){console.error('Knowledge tools: '+error.message);process.exitCode=1;}
