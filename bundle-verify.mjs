import fs from 'node:fs'
import path from 'node:path'
import {createRequire} from 'node:module'
const root=path.resolve('.local/latest')
const {build}=createRequire(root+'/package.json')('esbuild')
const meta=await build({absWorkingDir:root,stdin:{resolveDir:root,contents:"export {recoverMessageAddress,stringToHex} from 'viem'"},bundle:true,format:'esm',minify:true,metafile:true,outfile:path.resolve('docs/terminal/verify.js')})
let notices=''
for(const name of new Set(Object.keys(Object.values(meta.metafile.outputs)[0].inputs).map(f=>f.match(/^node_modules\/((?:.*node_modules\/)?(?:@[^/]+\/)?[^/]+)/)?.[1]).filter(Boolean))){
 const dir=root+'/node_modules/'+name
 const license=JSON.parse(fs.readFileSync(dir+'/package.json')).license
 console.log(name,license)
 notices+=name+'\n'+fs.readFileSync(dir+'/'+fs.readdirSync(dir).find(f=>/^license(\.md|\.txt)?$/i.test(f)),'utf8')+'\n'
}
fs.writeFileSync('docs/terminal/verify.LICENSE.txt',notices)
