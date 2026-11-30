// Postgres local sem Docker, para desenvolvimento. Em produção use um Postgres gerenciado ou o docker-compose.yml.
import EmbeddedPostgres from 'embedded-postgres';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const databaseDir = fileURLToPath(new URL('../.data/pg', import.meta.url));
const pg = new EmbeddedPostgres({
  databaseDir,
  user: 'galaxy',
  password: 'galaxy',
  port: 5433,
  persistent: true,
  // Sem isto o initdb herda o WIN1252 do Windows e qualquer emoji quebra a gravação.
  initdbFlags: ['--encoding=UTF8', '--locale=C'],
});

if (!existsSync(databaseDir)) await pg.initialise();
await pg.start();
try {
  await pg.createDatabase('btsgalaxy');
} catch {
  // já existe
}
console.log('Postgres pronto: postgresql://galaxy:galaxy@localhost:5433/btsgalaxy  (Ctrl+C para parar)');

const stop = async () => {
  await pg.stop();
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
