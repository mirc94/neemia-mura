// Eseguito nella pagina del gioco: raccoglie la geometria statica della zona (triangoli in coordinate del mondo),
// il colore medio di ogni materiale e le luci. Restituisce {meta, bin(base64)}.
(()=>{const g=window.__g,T=g.THREE,W=g.world;W.updateMatrixWorld(true);
const box=window.__BOX||null;// [x0,x1,z0,z1] facoltativo
const npcSet=new Set();for(const n of g.NPCS)n.g&&n.g.traverse(o=>npcSet.add(o));
const avgCache=new Map();const cv=document.createElement('canvas');cv.width=cv.height=8;const cx=cv.getContext('2d',{willReadFrequently:true});
const s2l=c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4;
function albedo(m){let c=m.color?m.color.clone():new T.Color(1,1,1);const mp=m.map;if(mp&&mp.image){let a=avgCache.get(mp);if(!a){try{cx.clearRect(0,0,8,8);cx.drawImage(mp.image,0,0,8,8);const d=cx.getImageData(0,0,8,8).data;let r=0,gg=0,b=0;for(let i=0;i<256;i+=4){r+=s2l(d[i]/255);gg+=s2l(d[i+1]/255);b+=s2l(d[i+2]/255);}a=[r/64,gg/64,b/64];}catch(e){a=[.6,.6,.6];}avgCache.set(mp,a);}c.r*=a[0];c.g*=a[1];c.b*=a[2];}
 return [c.r,c.g,c.b].map(x=>Math.min(.9,x));}
const ok=m=>m&&!m.transparent&&m.blending===T.NormalBlending&&m.depthWrite!==false&&m.visible!==false&&!(m.emissiveIntensity>1.5&&m.emissive&&m.emissive.getHex());
const objs=[],chunks=[];let nv=0;const v=new T.Vector3(),nn=new T.Vector3(),nm=new T.Matrix3();
function vis(o){for(let q=o;q;q=q.parent){if(!q.visible)return false;if(q===W)return true;}return false;}
function inProp(o){for(let q=o;q&&q!==W;q=q.parent)if(q.userData&&q.userData.prop)return true;return false;}
W.traverse(o=>{if(!o.isMesh||o.isInstancedMesh||o.isSkinnedMesh||npcSet.has(o)||!vis(o))return;
 const mats=Array.isArray(o.material)?o.material:[o.material];if(!mats.every(ok))return;
 const ge=o.geometry;if(!ge||!ge.attributes.position)return;ge.computeBoundingBox();
 const bb=ge.boundingBox.clone().applyMatrix4(o.matrixWorld),sz=bb.getSize(new T.Vector3()),c=bb.getCenter(new T.Vector3());
 if(box&&(c.x<box[0]||c.x>box[1]||c.z<box[2]||c.z>box[3]))return;
 const occ=inProp(o);// solo ostacolo, senza lightmap
 const ni=ge.index?ge.toNonIndexed():ge;const P=ni.attributes.position,N=ni.attributes.normal;const cnt=P.count;if(cnt>60000)return;
 if(!occ&&Math.max(sz.x,sz.y,sz.z)<.35)return;
 nm.getNormalMatrix(o.matrixWorld);const pos=new Float32Array(cnt*3),nor=new Float32Array(cnt*3);
 for(let i=0;i<cnt;i++){v.fromBufferAttribute(P,i).applyMatrix4(o.matrixWorld);pos.set([v.x,v.y,v.z],i*3);if(N){nn.fromBufferAttribute(N,i).applyMatrix3(nm).normalize();nor.set([nn.x,nn.y,nn.z],i*3);}}
 // colore per triangolo (gruppi multi-materiale)
 const tc=new Float32Array(cnt/3*3);const groups=ni.groups&&ni.groups.length?ni.groups:[{start:0,count:cnt,materialIndex:0}];
 for(const gr of groups){const al=albedo(mats[gr.materialIndex]||mats[0]);for(let t=gr.start/3;t<(gr.start+gr.count)/3;t++)tc.set(al,t*3);}
 const key=cnt+'|'+[c.x,c.y,c.z,sz.x,sz.y,sz.z].map(x=>x.toFixed(2)).join(',');
 objs.push({key,occ,cnt,v0:nv});nv+=cnt;chunks.push(pos,nor,tc);});
// binario: per ogni oggetto pos(cnt*3) nor(cnt*3) col(cnt) float32
let tot=0;for(const c of chunks)tot+=c.length;const all=new Float32Array(tot);let o=0;for(const c of chunks){all.set(c,o);o+=c.length;}
const L=[];g.scene.traverse(l=>{if(!l.isLight||!l.visible)return;const p=l.getWorldPosition(new T.Vector3());const e={type:l.type,i:l.intensity,c:[l.color.r,l.color.g,l.color.b],p:p.toArray(),d:l.distance||0};
 if(l.target){l.target.updateMatrixWorld();e.t=l.target.getWorldPosition(new T.Vector3()).toArray();}if(l.isSpotLight){e.angle=l.angle;e.pen=l.penumbra;}if(l.isHemisphereLight)e.g=[l.groundColor.r,l.groundColor.g,l.groundColor.b];L.push(e);});
const u8=new Uint8Array(all.buffer);let bin='';for(let i=0;i<u8.length;i+=0x8000)bin+=String.fromCharCode.apply(null,u8.subarray(i,i+0x8000));
return {meta:{objs,lights:L,envI:g.scene.environmentIntensity,zone:g.S.zone},bin:btoa(bin)};})()
