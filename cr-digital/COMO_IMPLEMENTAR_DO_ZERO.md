# Como Subir o Sistema do Zero

## 1. Pré-requisitos
- **Docker Desktop** (ou Colima no Mac)
- **.NET 10 SDK** e **Node.js 20+**

## 2. Subir Infraestrutura e Dados
Dentro da pasta `cr-digital/`:

```bash
docker compose up -d postgres redis rabbitmq
./scripts/carregar-dados.sh
```
> Aguarde a mensagem `"Banco cr-postgres carregado e normalizado com sucesso!"`.

## 3. Iniciar Backend e Frontend
**Terminal 1 (API .NET 10):**
```bash
cd cr-digital
CR_DB_HOST=localhost CR_DB_PORT=55434 dotnet run --project src/CrDigital.Api
```

**Terminal 2 (Frontend React):**
```bash
cd cr-digital/frontend
npm install && npm run dev
```

Acesse **`http://localhost:5173`**.

> **Login Google e GitHub (Opcional):** Para autenticar com contas reais do Google ou GitHub, copie `.env.example` (backend) e `frontend/.env.example` (frontend) e preencha `GOOGLE_CLIENT_ID` / `VITE_GOOGLE_CLIENT_ID` e `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` / `VITE_GITHUB_CLIENT_ID`. Sem essas credenciais, os botões exibem o modal de **provedor não configurado**, mantendo o **Acesso Local (com 2FA)** e **SAML** funcionais.

## 4. Testes Automatizados
```bash
cd cr-digital && dotnet test CrDigital.slnx
cd cr-digital/frontend && npx vitest run && npx playwright test
```
