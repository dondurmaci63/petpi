// OpenFst sembol tablosu
const fs=require('fs');const b=fs.readFileSync(process.argv[2]);
let o=b.indexOf('words.txt')+9; o+=8; const n=Number(b.readBigInt64LE(o)); o+=8; const k=[];
for(let i=0;i<n;i++){const l=b.readInt32LE(o);o+=4;k.push(b.toString('utf8',o,o+l));o+=l+8;}
fs.writeFileSync('kelimeler.txt',k.join('\n'));console.log(n,k.length,k.slice(0,12),k.slice(-8),b.length-o);
