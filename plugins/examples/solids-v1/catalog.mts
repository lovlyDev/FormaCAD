import { block, catalog, cylinder, input, sphere } from "../../sdk/typescript/index.mts";
console.log(JSON.stringify(catalog({
  ball: sphere("Шар",input("radius")),
  pin: cylinder("Pin",2.5,input("height")),
  plate: block("Plate",10,8,2),
})));
