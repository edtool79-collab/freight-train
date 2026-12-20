#!/usr/bin/env node
import fs from 'node:fs'
fs.mkdirSync('.freight-train',{recursive:true})
process.chdir('.freight-train')
process.argv.push('--cli')
await import('./server.mjs')
