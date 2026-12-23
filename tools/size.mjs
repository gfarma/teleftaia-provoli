// Πόσα κατεβάζει κάποιος την πρώτη φορά, συμπιεσμένα όπως τα στέλνει το GitHub Pages. Πάνω από 25 MB σταματά τη δημοσίευση.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
// Το vision_wasm_internal κατεβαίνει μόνο όπου δεν δουλεύει ο worker, και τότε στη θέση του άλλου.
let sum = 0; const walk = (d) => readdirSync(d).forEach((f) => { const p = `${d}/${f}`; if (statSync(p).isDirectory()) return walk(p); if (/LICENSE|vision_wasm_internal/.test(f)) return; const n = gzipSync(readFileSync(p)).length; sum += n; if (n > 1e5) console.log((n / 1e6).toFixed(2), 'MB', p); });
walk('dist'); console.log('Σύνολο', (sum / 1e6).toFixed(2), 'MB'); if (sum > 25e6) process.exit(1);
