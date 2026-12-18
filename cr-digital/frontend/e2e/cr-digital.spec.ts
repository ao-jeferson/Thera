import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test.describe('CR Digital — Fluxos Multi-Tela E2E e Acessibilidade WCAG', () => {
  test('navega entre Dashboard, Rituais, Sala de Reunião e PIAPs, autentica via SSO e passa no Axe', async ({ page }) => {
    await page.goto('/');

    // 1. Home: Dashboard KPIs + Mapa de Atenção
    await expect(page.getByRole('heading', { name: /Painel Executivo/i })).toBeVisible();
    await expect(page.getByText(/Unidade Industrial Alfa/i)).toBeVisible();

    await page.getByLabel('Selecionar planta industrial').selectOption('2');
    await expect(page.getByText(/Unidade Industrial Beta/i)).toBeVisible();

    // 2. Tela Rituais (N1-N5): paginação + entrada na Sala
    await page.getByRole('link', { name: /Rituais \(N1–N5\)/i }).click();
    await expect(page.getByRole('heading', { name: /Iniciar Novo Ritual/i })).toBeVisible();
    await page.getByRole('button', { name: 'Próxima página' }).click();
    await expect(page.getByText('Página 2')).toBeVisible();

    await page.getByRole('button', { name: 'Entrar na Sala', exact: true }).first().click();

    // 3. Tela Sala de Reunião: cronômetro + presença + ata
    await expect(page.getByRole('heading', { name: /Sala de Reunião #/i })).toBeVisible();
    await page.getByRole('button', { name: 'Iniciar cronômetro' }).click();
    await expect(page.getByRole('button', { name: 'Pausar cronômetro' })).toBeVisible();
    await page.getByRole('button', { name: 'Pausar cronômetro' }).click();

    // 4. Tela Anomalias (PIAPS): busca global
    await page.getByRole('link', { name: /Anomalias \(PIAPS\)/i }).click();
    await expect(page.getByRole('heading', { name: /Anomalias Operacionais/i })).toBeVisible();
    await expect(page.getByLabel('Buscar PIAPs por texto')).toBeVisible();

    // 5. Página Como Usar (/guia)
    await page.getByRole('link', { name: /Como Usar/i }).click();
    await expect(page.getByRole('heading', { name: /Como Usar o CR Digital/i })).toBeVisible();

    // 6. Login SSO no modal (Material UI)
    await page.getByRole('button', { name: /Entrar \/ Criar Conta/i }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByRole('button', { name: /Entrar \/ Criar com SAML Corporativo/i }).click();
    await expect(page.getByRole('button', { name: /Sair da conta Usuário SAML/i })).toBeVisible();

    // 7. Criar nova reunião real autenticado (valida Content-Type JSON sem 415)
    await page.getByRole('link', { name: /Rituais \(N1–N5\)/i }).click();
    await page.getByRole('button', { name: /Criar e Entrar na Sala/i }).click();
    await expect(page.getByRole('heading', { name: /Sala de Reunião #/i })).toBeVisible();

    // 8. Auditoria WCAG 2.1 A/AA
    const accessibilityResults = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa'])
      .analyze();
    expect(accessibilityResults.violations).toEqual([]);
  });
});
