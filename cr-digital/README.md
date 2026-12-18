# CR Digital — Gestão de Rotinas Industriais e Excelência Operacional

Plataforma corporativa multi-tenant para condução de rituais operacionais **N1–N5**, monitoramento em tempo real dos 4 KPIs industriais (**Delay, Speed Loss, Waste e OEE**), apontamento de anomalias (**PIAPS**), escalonamento hierárquico rastreável e planos de ação.

## Documentação

- **Visão de Negócio, Comercial e Usuário:** [NEGOCIO_E_COMERCIAL.md](file:///Users/jao/workspace/Thera/cr-digital/NEGOCIO_E_COMERCIAL.md)
- **Arquitetura e Guia Técnico:** [GUIA_TECNICO.md](file:///Users/jao/workspace/Thera/cr-digital/GUIA_TECNICO.md)
- **Como Subir do Zero (Passo a Passo Simples):** [COMO_IMPLEMENTAR_DO_ZERO.md](file:///Users/jao/workspace/Thera/cr-digital/COMO_IMPLEMENTAR_DO_ZERO.md)
- **Decisões de Arquitetura:** [DECISOES.md](file:///Users/jao/workspace/Thera/cr-digital/DECISOES.md)

## Início Rápido

```bash
docker compose up -d --build
./scripts/carregar-dados.sh
dotnet test CrDigital.slnx
```
