import fs from 'node:fs';
import path from 'node:path';
export const STARTER_FILES=Object.freeze({
  'README.md':'# PES v2 example product starter\n\nThis is an example, not a deployed product or certified release. Use PES governance before implementation or deployment.\n\nStack: Next.js web, ASP.NET Core minimal API, PostgreSQL and Docker Compose. Review dependencies and provider terms for your environment.\n\nRun npm install inside apps/web and then npm run dev; use .NET SDK 10 to run dotnet run --project apps/api/Api.csproj. Configure Postgres credentials securely before Docker Compose. The API health endpoint is only liveness; it does not prove database connectivity.\n\nDo not commit passwords or .env files. Scaffold generation is not human scope approval.\n',
  '.gitignore':'node_modules/\n.next/\nbin/\nobj/\n.env\n.env.*\n!.env.example\n',
  'apps/web/package.json':JSON.stringify({
    name:'pes-product-web',private:true,version:'0.1.0',
    scripts:{dev:'next dev',build:'next build',start:'next start'},
    dependencies:{next:'^15.0.0',react:'^19.0.0','react-dom':'^19.0.0'},
    devDependencies:{typescript:'^5.0.0','@types/node':'^22.0.0','@types/react':'^19.0.0'}
  },null,2)+'\n',
  'apps/web/tsconfig.json':JSON.stringify({
    compilerOptions:{target:'ES2017',lib:['dom','dom.iterable','esnext'],allowJs:true,skipLibCheck:true,
    strict:true,noEmit:true,esModuleInterop:true,module:'esnext',moduleResolution:'bundler',
    resolveJsonModule:true,isolatedModules:true,jsx:'preserve',incremental:true,plugins:[{name:'next'}]},
    include:['next-env.d.ts','**/*.ts','**/*.tsx','.next/types/**/*.ts'],exclude:['node_modules']
  },null,2)+'\n',
  'apps/web/next-env.d.ts':'/// <reference types="next" />\n/// <reference types="next/image-types/global" />\n',
  'apps/web/app/layout.tsx':'import type { ReactNode } from "react";\nexport const metadata = { title: "PES Product Starter", description: "Governed product starter" };\nexport default function RootLayout({ children }: { children: ReactNode }) { return <html lang="en"><body style={{fontFamily:"system-ui",padding:"2rem"}}>{children}</body></html>; }\n',
  'apps/web/app/page.tsx':'export default function Home() { return <main><h1>Product starter</h1><p>Approve PRD/TRD and follow PES v2 lifecycle gates before production.</p></main>; }\n',
  'apps/api/Api.csproj':'<Project Sdk="Microsoft.NET.Sdk.Web">\n  <PropertyGroup>\n    <TargetFramework>net10.0</TargetFramework>\n    <Nullable>enable</Nullable>\n    <ImplicitUsings>enable</ImplicitUsings>\n  </PropertyGroup>\n</Project>\n',
  'apps/api/Program.cs':'var builder = WebApplication.CreateBuilder(args);\nvar app = builder.Build();\napp.MapGet("/health/live", () => Results.Ok(new { status = "alive" }));\napp.MapGet("/api/version", () => Results.Ok(new { version = "starter" }));\napp.Run();\n',
  'database/README.md':'# Database\n\nCreate migrations and persistence boundaries only after TRD approval. No migrations or seeded credentials are included. Backups and recovery are deployment decisions, not automatically configured.\n',
  'compose.yaml':'services:\n  postgres:\n    image: postgres:17-alpine\n    environment:\n      POSTGRES_DB: __DOLLAR__{POSTGRES_DB:?Set POSTGRES_DB}\n      POSTGRES_USER: __DOLLAR__{POSTGRES_USER:?Set POSTGRES_USER}\n      POSTGRES_PASSWORD: __DOLLAR__{POSTGRES_PASSWORD:?Set POSTGRES_PASSWORD}\n    ports:\n      - "127.0.0.1:5432:5432"\n    volumes:\n      - pgdata:/var/lib/postgresql/data\nvolumes:\n  pgdata:\n'
});
export function inspectStarterPlan(root,output) {
  if(typeof output!=='string'||!output.trim())throw new Error('Explicit output directory is required');
  const workspace=fs.realpathSync(root),target=path.resolve(workspace,output);
  if(target===workspace||!target.startsWith(workspace+path.sep))throw new Error('Output must remain inside working repository');
  const relative=path.relative(workspace,target);
  if(relative.split(path.sep).some(segment=>segment==='..'||segment==='.git'||segment==='node_modules'))
    throw new Error('Cannot generate into protected or dependency directories');
  if(fs.existsSync(target))throw new Error('Refusing to overwrite an existing output directory');
  let probe=path.dirname(target);
  while(!fs.existsSync(probe))probe=path.dirname(probe);
  const real=fs.realpathSync(probe);
  if(real!==workspace&&!real.startsWith(workspace+path.sep))throw new Error('Output parent escapes repository');
  return {target,files:Object.keys(STARTER_FILES).sort(),approvalGranted:false,productionReady:false};
}
export function generateStarter(root,output) {
  const plan=inspectStarterPlan(root,output),parent=path.dirname(plan.target);
  fs.mkdirSync(parent,{recursive:true});
  if(fs.existsSync(plan.target)||fs.realpathSync(parent)!==path.resolve(parent))
    throw new Error('Output path changed or already exists');
  const temp=fs.mkdtempSync(path.join(parent,'.pes-starter-'));
  let completed=false;
  try {
    for(const [name,content] of Object.entries(STARTER_FILES)) {
      const file=path.join(temp,name);
      fs.mkdirSync(path.dirname(file),{recursive:true});
      fs.writeFileSync(file,content.replaceAll('__DOLLAR__','$'),{flag:'wx',mode:0o644});
    }
    fs.renameSync(temp,plan.target);completed=true;
    return {...plan,generated:true,message:'Starter generated; no dependencies installed or infrastructure provisioned'};
  }finally{if(!completed)fs.rmSync(temp,{recursive:true,force:true});}
}
