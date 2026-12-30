// Build the same original cars for Unity without a runtime importer.
// Run after npm ci in ../../flutter_app/engine. All fields are little endian.
import {createCar} from '../../flutter_app/engine/src/car.js';
import {writeFileSync} from 'node:fs';
const data=[];
function floats(...values) {
  if(!values.every(Number.isFinite)) throw Error('Bad geometry');
  data.push(Buffer.from(new Float32Array(values).buffer));
}
function indices(...values){
  if(!values.every(x=>Number.isInteger(x)&&x>=0&&x<65536))throw Error('Mesh overflow');
  data.push(Buffer.from(new Uint16Array(values).buffer));
}
for(const id of [0,1,2])for(const low of [false,true]){
  data.length=0;
  const {root}=createCar(id,'#FFFFFF',low);
  const wheels=root.getObjectByName('Wheelset');
  for(let i=0;i<4;i++)floats(...wheels.instanceMatrix.array.slice(16*i+12,16*i+15));
  for(const mesh of [root.getObjectByName('Monocoque'),wheels]){
    const {attributes:g,index}=mesh.geometry;
    indices(g.position.count,index.count);
    for(let i=0;i<g.position.count;i++){
      for(const a of [g.position,g.normal,g.color,g.finish])
        floats(...a.array.slice(i*a.itemSize,(i+1)*a.itemSize));
    }
    indices(...index.array);
  }
  const filename='Car'+id+(low?'Lite':'')+'.bytes';
  writeFileSync(new URL('../Assets/Game/Models/Resources/'+filename,import.meta.url),Buffer.concat(data));
  console.log(filename,Buffer.concat(data).length);
}
