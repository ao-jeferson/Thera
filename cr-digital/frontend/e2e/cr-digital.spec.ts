import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test.describe('CR Digital — Fluxos Reais E2E e Acessibilidade WCAG', () => {
  test('carrega dashboard, pagina reuniões, opera cronômetro, autentica via SSO e passa no Axe', async ({ page }) => {
    await page.goto('/');

    // 1. Dashboard KPIs carregados da API .NET 10
    await expect(page.getByRole('heading', { name: /Painel de Indicadores/i })).toBeVisible();
    await expect(page.getByText(/Unidade Industrial Alfa/i)).toBeVisible();

    // 2. Troca de planta atualiza KPIs
    await page.getByLabel('Selecionar planta industrial').selectOption('2');
    await expect(page.getByText(/Unidade Industrial Beta/i)).toBeVisible();

    // 3. Cronômetro de pilar funciona e anuncia tempo
    await page.getByRole('button', { name: 'Iniciar cronômetro' }).click();
    await expect(page.getByRole('button', { name: 'Pausar cronômetro' })).toBeVisible();
    await page.getByRole('button', { name: 'Pausar cronômetro' }).click();

    // 4. Paginação de reuniões
    await page.getByRole('button', { name: 'Próxima página' }).click();
    await expect(page.getByText('Página 2')).toBeVisible();

    // 5. Login SSO no modal acessível
    await page.getByRole('button', { name: /Entrar \(SSO \/ 2FA\)/i }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByRole('button', { name: /Entrar com SAML Corporativo/i }).click();
    await expect(page.getByRole('button', { name: /Sair da conta Usuário SAML/i })).toBeVisible();

    // 6. Auditoria automática de acessibilidade (WCAG 2.1 A/AA)
    const accessibilityResults = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa'])
      .analyze();
    expect(accessibilityResults.violations).toEqual([]);
  });
});
