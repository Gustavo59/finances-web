# Finances - Web

Site do Finances: verbas, parcelas, metas e o futuro do dinheiro. React + Vite + Ant Design, em `http://localhost:3003`. Os dados vêm da [finances-api](../finances-api).

## O que dá para fazer

| Tela                        | Funções                                                                                                |
| --------------------------- | ------------------------------------------------------------------------------------------------------ |
| **Início**                  | Quanto dá para gastar, saldo de cada verba e carteira, próximas contas, limites e gastos por categoria |
| **Transações**              | Busca, filtros, edição de várias de uma vez e exportação em CSV                                        |
| **Parcelamentos**           | Progresso, quitar antes, editar a compra inteira                                                       |
| **Futuro**                  | Cada verba mês a mês, planos, e o simulador "Dá pra fazer?"                                            |
| **Contas recorrentes**      | Mensais e anuais, com a próxima data                                                                   |
| **Metas**                   | Quanto há em cada uma e quando chega                                                                   |
| **Viagens**                 | Tudo o que uma viagem custou                                                                           |
| **Verbas** e **Categorias** | Criar e editar, com cor e ícone; salário e valor por mês                                               |
| **Importar fatura**         | PDF do cartão, com o que já foi lançado desmarcado                                                     |

Atalhos: `N` nova transação, `T` transferência, `/` busca. Clicar num saldo negativo explica de onde ele veio.

## Como se encaixa

```mermaid
flowchart LR
  B["Navegador"] --> N["nginx :3003<br/>arquivos do site"]
  B -- "todos os números" --> A["finances-api<br/>:8093"]
```

O site só mostra: saldos, projeções, limites e metas chegam calculados da API.

## Como rodar

```sh
docker compose up -d --build
```

Para desenvolver, com Node 22 e a API no ar:

```sh
cp .env.example .env
npm install
npm run dev
```

## Variáveis de ambiente

| Variável       | O que é                                                                                                         | Padrão                         |
| -------------- | --------------------------------------------------------------------------------------------------------------- | ------------------------------ |
| `VITE_API_URL` | Endereço da API, com `/api/v1`. É gravado na construção: no Docker, vem de `build.args` no `docker-compose.yml` | `http://127.0.0.1:8093/api/v1` |

Ao mudar o endereço, mude também `connect-src` em `security-headers.conf`, ou o navegador bloqueia os pedidos. E o endereço do site precisa estar em `CORS_ORIGINS` da API.

## Estrutura

```
src/pages/        uma tela por arquivo
src/components/   o que elas dividem
src/api/          um arquivo por assunto da API; tipos em types.ts
src/context/      a verba selecionada
src/utils/        regras sem tela, com testes
nginx.conf        serve o site; security-headers.conf restringe o que a página acessa
```

React 19, TypeScript, Vite, Ant Design e seus gráficos, TanStack Query, React Router e Axios. As convenções estão em [CLAUDE.md](CLAUDE.md).

## Testes

```sh
node scripts/check.mjs   # formato, lint, tipos e testes, tudo junto
```

O hook de push roda o mesmo comando e barra o que falhar. Código que já passou não é checado de novo.

## Voltar a uma versão anterior

As imagens Docker das três últimas versões ficam neste computador (`release.mjs` dá nome a elas):

```sh
node scripts/images.mjs                  # quais existem
node scripts/images.mjs rollback 1.2.0   # roda aquela de novo
```

Isso troca só o código.
