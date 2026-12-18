# Como Subir o Sistema do Zero (Guia Simples)

Este guia foi feito para qualquer pessoa conseguir rodar o **CR Digital** no próprio computador, mesmo sem experiência avançada.

---

## Passo 1: O que você precisa ter instalado
1. **Docker Desktop** (ou Colima no Mac) — é o programa que roda o banco de dados e os serviços automaticamente.
2. **.NET 10 SDK** — para rodar o servidor (backend).
3. **Node.js (versão 20 ou superior)** — para rodar a tela do sistema (frontend).

---

## Passo 2: Baixar e preparar os dados
Abra o terminal dentro da pasta `cr-digital` e rode:

```bash
# 1. Subir o banco de dados, Redis, RabbitMQ, Keycloak e monitoramento
docker compose up -d postgres redis rabbitmq keycloak

# 2. Carregar os dados de exemplo das 12 fábricas
./scripts/carregar-dados.sh
```
> Quando aparecer **"Banco cr-postgres carregado e normalizado com sucesso!"**, o banco está pronto.

---

## Passo 3: Ligar o Sistema (Backend + Tela)
Abra **dois terminais**:

**Terminal 1 (Backend / API):**
```bash
cd cr-digital
CR_DB_HOST=localhost CR_DB_PORT=55434 dotnet run --project src/CrDigital.Api
```

**Terminal 2 (Frontend / Tela):**
```bash
cd cr-digital/frontend
npm install
npm run dev
```

Agora abra seu navegador em **`http://localhost:5173`**!

---

## Passo 4: Como testar se tudo está funcionando
Para rodar todos os testes automáticos de uma vez:

```bash
# Testes do servidor (.NET)
cd cr-digital
dotnet test CrDigital.slnx

# Testes da tela (React + Acessibilidade)
cd frontend
npx vitest run
```
