#!/usr/bin/env node
import {inspect,history} from './agent.mjs'
import {createInterface} from 'node:readline'
import {dispatch} from './protocol.mjs'
const print=x=>process.stdout.write(JSON.stringify(x)+'\n')
const [, ,mode,p]=process.argv
if(mode==='--mcp'){
 for await(const line of createInterface({input:process.stdin,crlfDelay:Infinity})){
 try{await dispatch(JSON.parse(line),print)}catch{print({jsonrpc:'2.0',id:null,error:{code:-32700,message:'Parse error'}})}
 }
}else try{print(mode==='--history'?await history(Number(p??6)):await inspect({shares:Number(mode??10),upProbability:p===undefined?null:Number(p)}))}
catch{print({execution:false,status:'wait',reason:'invalid input'});process.exitCode=1}
