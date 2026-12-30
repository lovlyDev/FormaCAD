export type Length = number | {readonly input:string};
export type Solid = {name:string} & (
  {shape:"sphere";radius:Length} |
  {shape:"cylinder";radius:Length;height:Length} |
  {shape:"block";width:Length;depth:Length;height:Length}
);
export interface Catalog {api:"1.0";features:Record<string,Solid>}
const key = (s:string) => /^[a-z][a-zA-Z0-9_]{0,40}$/.test(s);
export function input(name:string):Length {
  if (!key(name)) throw new Error("Invalid input ID");
  return {input:name};
}
export function sphere(name:string,radius:Length):Solid {return {shape:"sphere",name,radius};}
export function cylinder(name:string,radius:Length,height:Length):Solid {return {shape:"cylinder",name,radius,height};}
export function block(name:string,width:Length,depth:Length,height:Length):Solid {return {shape:"block",name,width,depth,height};}
export function catalog(features:Record<string,Solid>):Catalog {
  const entries = Object.entries(features);
  if (!entries.length || entries.length>32) throw new Error("Invalid feature count");
  for (const [id,solid] of entries) {
    if (!key(id) || !solid.name.trim() || Array.from(solid.name).length>80 || /[\u0000-\u001f\u007f-\u009f]/.test(solid.name))
      throw new Error("Invalid feature definition");
    const fields = {sphere:["radius"],cylinder:["radius","height"],block:["width","depth","height"]}[solid.shape];
    if (!fields || Object.keys(solid).length!==fields.length+2) throw new Error("Invalid solid");
    for (const f of fields) {
      const d = (solid as unknown as Record<string,Length>)[f];
      if (typeof d==="number" ? !(d>0 && d<=10000) : !d || typeof d.input!=="string" || !key(d.input) || Object.keys(d).length!==1)
        throw new Error("Invalid length "+f);
    }
  }
  return {api:"1.0",features};
}
