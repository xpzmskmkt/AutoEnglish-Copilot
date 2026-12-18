'use strict'
// Replace only reserved PE resource slots. pkg's appended payload must stay at its original offset.
module.exports=function embed(b,ico){
 const u=i=>b.readUInt32LE(i),w=i=>b.readUInt16LE(i),pe=u(60)
 let r,va
 for(let i=pe+24+w(pe+20),n=w(pe+6);n--;i+=40){
   if(b.toString('ascii',i,i+5)==='.rsrc'){r=u(i+20);va=u(i+12)}
 }
 if(!r||ico.readUInt16LE(4)!==6)throw Error('Missing icon resources')
 const entries=o=>Array.from({length:w(r+o+12)+w(r+o+14)},(_,i)=>[u(r+o+16+8*i),u(r+o+20+8*i)&0x7fffffff])
 const slots=new Map()
 for(const [type,d] of entries(0))if(type===3||type===14){
   for(const [id,e] of entries(d))for(const [,f] of entries(e)){
     slots.set(type+':'+id,{p:u(r+f)-va+r,size:u(r+f+4),field:r+f+4})
   }
 }
 const group=slots.get('14:1')
 if(!group||group.size!==90||w(group.p+4)!==6)throw Error('Unexpected icon group')
 for(let i=0;i<6;i++){
   const g=group.p+6+14*i,o=6+16*i
   const slot=slots.get('3:'+w(g+12))
   const n=ico.readUInt32LE(o+8),start=ico.readUInt32LE(o+12)
   if(!slot||n>slot.size||start+n>ico.length||b[g]!==ico[o])throw Error('Incompatible icon size')
   b.fill(0,slot.p,slot.p+slot.size)
   ico.copy(b,slot.p,start,start+n)
   b.writeUInt32LE(n,slot.field)
   b.writeUInt32LE(n,g+8)
 }
}
