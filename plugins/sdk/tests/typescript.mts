import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { catalog, input, sphere, block, cylinder } from "../typescript/index.mts";

const spec = catalog({
  ball: sphere("Шар",input("radius")),
  pin: cylinder("Pin",2.5,input("height")),
  plate: block("Plate",10,8,2),
});
assert.deepEqual(spec,JSON.parse(readFileSync(new URL("./catalog.json",import.meta.url),"utf8")));
for (const value of [-1,0,10001,Infinity,NaN]) assert.throws(() => catalog({ball:sphere("Ball",value)}));
assert.throws(() => input("../x"));
