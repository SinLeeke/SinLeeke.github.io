// Abre el sitio en este computador: node pruebas/ver.mjs [puerto]. Los dibujos de las visitas quedan en memoria y se pierden al cerrarlo.
import { servir } from './servidor.mjs'; console.log((await servir(undefined, +process.argv[2] || 8321)).url);
