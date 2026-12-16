'use strict';
const fs=require('node:fs'),crypto=require('node:crypto');
const hash=crypto.createHash('sha256'),chunk=Buffer.allocUnsafe(262144);
const game=fs.openSync('Play Atelier.html','r');
try{
 let size;
 while((size=fs.readSync(game,chunk,0,chunk.length,null))>0)hash.update(chunk.subarray(0,size));
}finally{fs.closeSync(game);}
const id=hash.digest('hex');
if(require.main===module)console.log(id);
module.exports={id};
