import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test.describe('CR Digital — Fluxo Completo E2E (Login Gate, Teams, War Room, PIAPs e WCAG)', () => {
  test('executa todas as funcionalidades do sistema com gravação em vídeo', async ({ page }) => {
    await page.goto('/');

    // 1. Sem login: Login Gate protege dados fabris
    await expect(page.getByRole('heading', { name: /Bem-vindo ao CR Digital/i })).toBeVisible();
    await expect(page.getByText(/Unidade Industrial Alfa/i)).not.toBeVisible();

    // 2. Autenticação via SSO SAML (JIT Provisioning)
    await page.getByRole('button', { name: /Entrar ou Criar Conta Agora/i }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByRole('button', { name: /Entrar \/ Criar com SAML Corporativo/i }).click();
    await expect(page.getByRole('button', { name: /Sair da conta Usuário SAML/i })).toBeVisible();

    // 3. Home / Dashboard Executivo + troca de planta
    await expect(page.getByRole('heading', { name: /Painel Executivo/i })).toBeVisible();
    await expect(page.getByText(/Unidade Industrial Alfa/i)).toBeVisible();
    await page.getByLabel('Selecionar planta industrial').selectOption('2');
    await expect(page.getByText(/Unidade Industrial Beta/i)).toBeVisible();

    // 4. Rituais (N1-N5): paginação + copiar link + criar nova reunião
    await page.getByRole('link', { name: 'Rituais' }).click();
    await expect(page.getByRole('heading', { name: /Iniciar Novo Ritual/i })).toBeVisible();
    await page.getByRole('button', { name: 'Próxima página' }).click();
    await expect(page.getByText('Página 2')).toBeVisible();
    await page.getByRole('button', { name: /Copiar link da sala/i }).first().click();

    await page.getByRole('button', { name: /Criar e Entrar na Sala/i }).click();

    // 5. Sala de Reunião (War Room estilo Teams): cronômetro + convite + 4 abas
    await expect(page.getByRole('heading', { name: /Sala de Reunião #/i })).toBeVisible();
    await page.getByRole('button', { name: /Convidar \(Copiar Link\)/i }).click();
    await page.getByRole('button', { name: 'Iniciar cronômetro' }).click();
    await page.getByRole('button', { name: 'Pausar cronômetro' }).click();

    await page.getByRole('tab', { name: /Presença/i }).click();
    await page.getByRole('tab', { name: /KPIs, PIAPs/i }).click();
    await page.getByRole('tab', { name: /Ata & Transcrição/i }).click();
    await expect(page.getByLabel(/Transcrição da pauta/i)).toBeVisible();

    // 6. PIAPS: métricas, busca global e filtro Top 3
    await page.getByRole('link', { name: 'PIAPS' }).click();
    await expect(page.getByRole('heading', { name: /Anomalias Operacionais/i })).toBeVisible();
    await page.getByLabel('Buscar PIAPs por texto').fill('motor');
    await page.getByRole('button', { name: /Somente Top 3/i }).click();

    // 7. Página Como Usar
    await page.getByRole('link', { name: 'Como Usar' }).click();
    await expect(page.getByRole('heading', { name: /Como Usar o CR Digital/i })).toBeVisible();

    // 8. Auditoria WCAG 2.1 A/AA
    const accessibilityResults = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa'])
      .analyze();
    expect(accessibilityResults.violations).toEqual([]);
  });
});
