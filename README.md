# BTS GALAXY — plataforma de rifas online

Monorepo com **API NestJS + PostgreSQL/Prisma** (`apps/api`) e **site Next.js 15 + Tailwind** (`apps/web`).
Pagamento por **PIX do Mercado Pago** com confirmação por webhook assinado, reserva de números sem colisão e
**sorteio auditável** por compromisso e revelação. Nome, logo, cores e textos legais são editáveis no painel.

## Rodar localmente (Windows, sem Docker)

```powershell
npm install
npm run db:local          # deixa o Postgres embutido rodando (porta 5433); use outro terminal para o resto
copy apps\api\.env.example apps\api\.env   # depois troque JWT_SECRET e ADMIN_PASSWORD
cd apps/api; npx prisma migrate deploy; npm run db:seed; cd ../..
npm run dev:api           # http://localhost:4000/api
npm run dev:web           # http://localhost:3000
```

Com Docker, `docker compose up -d` sobe o mesmo Postgres na porta 5433.

Admin inicial: `ADMIN_EMAIL` / `ADMIN_PASSWORD` do `.env` (criado pelo seed). Com `PAYMENT_PROVIDER=mock`, a página do
pedido mostra o botão **Simular pagamento**, que só existe fora de produção.

Testes: `npm test` (preço, sorteio, CPF, assinatura do webhook, sorteio aleatório) e `npm run test:concurrency -w apps/api`
(30 pedidos simultâneos disputando os mesmos números contra o banco real: exatamente 1 vence).

## Como funciona por dentro

| Tema | Onde | Garantia |
|---|---|---|
| Reserva de números | `apps/api/src/orders/tickets.ts` | `INSERT ... ON CONFLICT` na chave `(raffleId, number)`: dois pedidos nunca levam o mesmo número; reserva vencida é reaproveitada na hora |
| Preço e descontos | `apps/api/src/raffles/pricing.ts` | Recalculado só no servidor; o front apenas mostra a cotação |
| Pedido e PIX | `apps/api/src/orders/orders.service.ts` | Limite de 3 pedidos pendentes por rifa; falha no gateway libera os números |
| Confirmação | webhook `POST /api/payments/webhook/mercadopago` | Assinatura `x-signature` (HMAC) conferida, pagamento reconsultado na API do Mercado Pago, valor e `external_reference` batem com o pedido; transição `PENDING → PAID` é condicional (idempotente) |
| Webhook perdido | varredura a cada 30 s + consulta ao abrir o pedido | Pedido pendente é reconsultado no gateway antes de expirar |
| Pagamento atrasado | `confirmPaid` | Recupera os números se ainda livres, completa com aleatórios, ou marca **reembolso pendente** |
| Sorteio | `apps/api/src/draws/` | `HMAC-SHA256(semente, rifa|hash dos vendidos|entropia externa) mod vendidos`; o hash da semente é público desde a criação, a entropia externa (resultado da Loteria Federal) só existe no dia; qualquer pessoa refaz a conta em `/sorteio/<id>` |
| Segurança | `apps/api/src/main.ts` | Cookie httpOnly + SameSite, bloqueio de escrita de outra origem (CSRF), helmet, rate-limit por rota, bcrypt, validação zod em toda entrada, upload só de imagem conferida pelos bytes |
| Auditoria | tabela `AuditLog` | Admin, pagamentos, webhooks inválidos e sorteios ficam registrados |

Contrato completo da API: [docs/API.md](docs/API.md).

## Produção

1. Postgres gerenciado; `DATABASE_URL` no `.env` da API; `npx prisma migrate deploy`.
2. `NODE_ENV=production`, `JWT_SECRET` aleatório (48+ bytes), `WEB_ORIGIN` = domínio do site.
3. Mercado Pago: `PAYMENT_PROVIDER=mercadopago`, `MP_ACCESS_TOKEN` (credencial de produção) e `MP_WEBHOOK_SECRET`
   (Suas integrações → Webhooks → assinatura secreta). `PUBLIC_API_URL` precisa ser **https** público: o webhook é
   `https://SEU_DOMINIO/api/payments/webhook/mercadopago`. Teste antes com as credenciais de teste.
4. Imagens: `STORAGE_DRIVER=s3` com qualquer storage S3-compatível (AWS S3, Cloudflare R2, MinIO).
5. E-mail: `SMTP_URL` (sem ele, as mensagens só vão para o log e para as notificações do site).
6. Rode a API atrás de um proxy https (Nginx/Caddy) servindo o Next e encaminhando `/api` para a API
   (ou use o rewrite do próprio Next com `API_URL`).
7. Backup diário do banco: pedidos, números e sorteios são o registro oficial da campanha.

## Legislação — leia antes de vender

- **Autorização:** distribuição gratuita de prêmios mediante sorteio vinculada a pagamento depende de autorização
  federal (Lei 5.768/1971 e regulamentação da Secretaria de Prêmios e Apostas do Ministério da Fazenda). Venda sem
  autorização pode configurar contravenção (Decreto-Lei 3.688/1941, art. 51). Por isso o painel **não abre vendas sem o
  número do certificado de autorização** enquanto a opção estiver ligada em Configurações. Confirme o enquadramento da sua
  campanha com um advogado antes de vender.
- **Marca:** "BTS" e a imagem dos integrantes são protegidos (HYBE/BIGHIT MUSIC). O nome é só o valor inicial e pode ser
  trocado no painel; use imagens próprias ou licenciadas.
- **LGPD:** CPF, e-mail e telefone são coletados com aceite dos termos e da política de privacidade (editáveis no painel);
  a página de ganhadores mostra só o primeiro nome e o CPF mascarado.
- **Consumidor:** pedidos pagos de rifa cancelada ou sem números disponíveis ficam como **reembolso pendente** no painel.
  O estorno é feito no Mercado Pago e depois marcado como reembolsado.
- Participação apenas para maiores de 18 anos (validado no cadastro).
