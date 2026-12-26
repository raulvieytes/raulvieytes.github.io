// Puts a photo in assets/img ready for the site and prints its address. Never overwrites one.
//   node script/foto.mjs "photo.png" [new-name]
import { argumentos, guardarFoto } from "./comun.mjs";

const [archivo, nombre] = argumentos([]).resto;
console.log(await guardarFoto(archivo, nombre));
