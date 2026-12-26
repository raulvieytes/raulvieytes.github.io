// After any change that touches a picture or a chapter: light copies, letters against the PDF and script/check.rb.
//   node script/revisar.mjs [libro]
import { argumentos, revisar } from "./comun.mjs";

revisar(...argumentos([]).resto);
