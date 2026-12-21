import fs from 'node:fs'
import path from 'node:path'
import {createRequire} from 'node:module'
const root=path.resolve('.local/latest')
const {build}=createRequire(root+'/package.json')('esbuild')
const meta=await build({absWorkingDir:root,entryPoints:[path.resolve('manual.mjs')],nodePaths:[root+'/node_modules'],bundle:true,format:'esm',minify:true,metafile:true,outfile:path.resolve('docs/terminal/manual.js')})
let notices=''
for(const name of new Set(Object.keys(Object.values(meta.metafile.outputs)[0].inputs).map(f=>f.match(/^node_modules\/((?:.*node_modules\/)?(?:@[^/]+\/)?[^/]+)/)?.[1]).filter(Boolean))){
 const dir=root+'/node_modules/'+name
 const license=JSON.parse(fs.readFileSync(dir+'/package.json')).license
 console.log(name,license)
 const file=fs.readdirSync(dir).find(f=>/^license(-mit)?(\.md|\.txt)?$/i.test(f))
 if(!file){
  const repo=({'it-pushable':'alanshaw/it-pushable','race-signal':'achingbrain/race-signal','it-merge':'achingbrain/it','it-queueless-pushable':'achingbrain/it'})[name]
  if(!repo)throw Error(name)
  const res=await fetch('https://raw.githubusercontent.com/'+repo+'/HEAD/LICENSE-MIT')
  const licenseText=await res.text()
  if(!res.ok||!licenseText.includes('Permission is hereby granted'))throw Error(name)
  notices+=name+'\n'+licenseText+'\n';continue
 }
 notices+=name+'\n'+fs.readFileSync(dir+'/'+file,'utf8')+'\n'
}
fs.writeFileSync('docs/terminal/manual.LICENSE.txt',notices)
