// Puts a photo in assets/img ready for the site and prints its address. Never overwrites one.
//   node script/foto.mjs "photo.png" [new-name] --origen 'Pintura de Raúl Vieytes'
import { argumentos, guardarFoto } from "./comun.mjs";

const { opciones, resto } = argumentos(["origen"]);
console.log(await guardarFoto(resto[0], resto[1], opciones.origen?.[0]));
