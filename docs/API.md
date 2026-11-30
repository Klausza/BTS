# API BTS GALAXY

Base: `/api` (o Next faz proxy de `/api/*` para a API Nest em `localhost:4000`). Sessão em cookie httpOnly `bg_session`;
o front só usa `api()` de `apps/web/src/lib/api.ts`. Erros vêm como `{ message, statusCode, ...extra }` e `api()` lança `ApiError(message, status, data)`.
Dinheiro sempre em **centavos** (int). Números da rifa vão de `0` a `totalNumbers - 1` internamente e são exibidos de `1` a `totalNumbers` com zeros à esquerda (`padNumber` = valor + 1); `sold.txt` e o cálculo do sorteio usam o valor interno.
Datas em ISO UTC; exiba em `America/Sao_Paulo` (`dateTime`, `dateOnly` em `lib/format.ts`).

## Público
| Método | Rota | Resposta |
|---|---|---|
| GET | `/settings` | `SiteSettings` (tipos em `lib/types.ts`) |
| GET | `/raffles` | `Raffle[]` (sem `description`; ACTIVE, CLOSED e DRAWN; `draw: {winningNumber} \| null`) |
| GET | `/raffles/:slugOuId` | `Raffle` + `reservedCount` + `draw: {winningNumber, performedAt} \| null` |
| GET | `/raffles/:id/numbers?from=0&to=99` | `{ from, to, taken: [number, 'R'\|'S'][] }` faixa máx. 1000; R = reservado, S = vendido; ausente = livre |
| GET | `/raffles/:id/quote?qty=N` | `{ qty, grossCents, discountCents, totalCents, percentOff }` |
| GET | `/winners` | `[{ raffle:{id,slug,title,prize,images,totalNumbers}, winningNumber:'008', winnerName, winnerCpf:'***.982.***-**', performedAt }]` |
| GET | `/raffles/:id/draw` | `DrawInfo` (`result` só depois do sorteio) |
| GET | `/raffles/:id/draw/sold.txt` | texto `7,8,9` (números vendidos ordenados; só após sorteio) |

### Conferência do sorteio (refazer no navegador com WebCrypto)
```
soldListHash = sha256_hex( vendidos ordenados crescente, unidos por "," )
digest       = hmac_sha256_hex( chave = utf8(seed), msg = utf8(`${raffleId}|${soldListHash}|${externalEntropy}`) )
índice       = BigInt('0x' + digest) % BigInt(soldCount)
vencedor     = vendidos_ordenados[índice]
```
Conferir também `sha256_hex(seed) === seedHash` (o hash foi publicado na criação da rifa, antes das vendas).

## Autenticação
| Método | Rota | Corpo | Resposta |
|---|---|---|---|
| POST | `/auth/register` | `{name, email, password(8+), cpf, phone, birthDate:'YYYY-MM-DD', acceptTerms:true}` | `Me` + cookie. 409 e-mail/CPF repetido ou menor de 18 |
| POST | `/auth/login` | `{email, password}` | `Me` + cookie. 401 credenciais |
| POST | `/auth/logout` | — | `{ok}` |
| GET | `/auth/me` | — | `Me` ou 401 |
| PATCH | `/auth/me` | `{name?, phone?}` | `Me` |
| POST | `/auth/password` | `{current, next}` | `{ok}` |
| POST | `/auth/forgot` | `{email}` | `{ok}` (sempre) |
| POST | `/auth/reset` | `{token, password}` | `{ok}` |

## Cliente (logado)
| Método | Rota | Corpo / Resposta |
|---|---|---|
| POST | `/orders` | `{raffleId, numbers:int[]}` **ou** `{raffleId, quantity}` (compra rápida, números aleatórios) → `OrderView`. 409 com `data.unavailable:int[]` quando números escolhidos foram pegos; 409 cadastro incompleto / fora do mín-máx; 429 três pedidos pendentes; 502 falha do PIX |
| GET | `/orders?page=&size=&status=` | `{items:[{id,code,status,quantity,totalCents,createdAt,expiresAt,raffle:{title,slug,images}}], total, page, size}` |
| GET | `/orders/:id` | `OrderView` (também consulta o gateway; faça polling a cada 5 s enquanto `PENDING`) |
| POST | `/orders/:id/cancel` | `OrderView` |
| POST | `/payments/mock/:orderId/approve` | só com PIX simulado (`provider === 'mock'`): aprova o pedido → `OrderView` |
| GET | `/me/tickets` | `[{ raffle:{id,title,slug,status,totalNumbers,images,draw}, numbers:['007',...], won:boolean }]` |
| GET | `/me/notifications` | `{ items:[{id,title,body,link,read,createdAt}], unread }` |
| POST | `/me/notifications/read` | marca todas como lidas |

`OrderView.pixCode` é o "PIX copia e cola"; renderize o QR com `QRCodeSVG` de `qrcode.react` a partir dele.

## Admin (role ADMIN)
| Método | Rota | Corpo / Resposta |
|---|---|---|
| GET | `/admin/dashboard` | `{revenueCents, numbersSold, paidOrders, users, ordersByStatus:{PAID:n,...}, rafflesByStatus, daily:[{day:'YYYY-MM-DD',cents,orders}] (30 dias), top:[{id,title,soldCount,totalNumbers,priceCents,status}]}` |
| GET | `/admin/raffles` | `Raffle[]` (todas, inclusive DRAFT/CANCELLED) |
| GET | `/admin/raffles/:id` | `Raffle` + `draw` + `revenueCents, paidOrders, pendingOrders` |
| POST | `/admin/raffles` | `RaffleInput` → `Raffle` |
| PATCH | `/admin/raffles/:id` | `RaffleInput` completo → `Raffle`. `totalNumbers`/`priceCents` só mudam em DRAFT |
| POST | `/admin/raffles/:id/status` | `{status:'ACTIVE'\|'CLOSED'\|'CANCELLED'}`. Transições: DRAFT→ACTIVE/CANCELLED, ACTIVE→CLOSED/CANCELLED, CLOSED→ACTIVE/CANCELLED. Abrir exige `legalAuthorization` se `legal.requireAuthorization` |
| POST | `/admin/raffles/:id/draw` | `{externalEntropy}` (ex.: resultado da Loteria Federal). Exige CLOSED e nenhum pedido PENDING |
| GET | `/admin/orders?status=&raffleId=&q=&page=&size=` | `{items:[Order + user{id,name,email,phone,cpf} + raffle{id,title}], total, page, size}` |
| GET | `/admin/orders/:id` | `OrderView` + `paymentId` + `user` |
| POST | `/admin/orders/:id/cancel` | só PENDING |
| POST | `/admin/orders/:id/refunded` | REFUND_REQUIRED → REFUNDED (depois de devolver o dinheiro no gateway) |
| GET | `/admin/users?q=&page=` | `{items:[{id,name,email,cpf,phone,role,createdAt,_count:{orders}}], total, page, size}` |
| PATCH | `/admin/users/:id/role` | `{role:'USER'\|'ADMIN'}` |
| GET | `/admin/audit?entity=&page=` | `{items:[{id,actorId,action,entity,entityId,data,ip,createdAt}], total, page, size}` |
| GET/PUT | `/admin/settings` | `SiteSettings` (PUT recebe o objeto completo) |
| POST | `/admin/uploads` | multipart campo `file` (PNG/JPG/WEBP/GIF ≤ 5 MB) → `{url}` |

`RaffleInput`: `{ title, subtitle?, description, prize, images:string[] (urls de upload ou https), totalNumbers (10..1.000.000), priceCents, minPerOrder, maxPerOrder, reservationMinutes (30..1440 com Mercado Pago), discountTiers:[{minQty, percentOff}], quickBuyOptions:int[] (máx 6), salesEndAt?, drawAt?, legalAuthorization?, drawRules?, featured }`
