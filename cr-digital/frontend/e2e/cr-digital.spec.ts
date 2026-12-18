import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test.describe('CR Digital — Jornada E2E Completa (Cadastro, 2FA E-mail, GitHub SSO, War Room e PIAPs)', () => {
  test('explora todas as funcionalidades do sistema com gravação em vídeo', async ({ page, browser }) => {
    const emailNovo = `gestor.${Date.now()}@planta.com`;
    await page.goto('/');

    // 1. Sem login: Login Gate protege dados fabris
    await expect(page.getByRole('heading', { name: /Excelência Operacional em Tempo Real/i })).toBeVisible();
    await expect(page.getByText(/Unidade Industrial Alfa/i)).not.toBeVisible();
    await page.waitForTimeout(2500);

    // 2. Criar Conta Local com 2FA via E-mail ativado
    await page.getByRole('button', { name: /Entrar ou Criar Conta Agora/i }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByRole('tab', { name: 'Criar Conta' }).click();
    await page.getByLabel(/Nome completo/i).fill('Gestor Teste E2E');
    await page.getByLabel(/E-mail corporativo/i).fill(emailNovo);
    await page.getByLabel(/Senha \(mín\. 8 caracteres\)/i).fill('SenhaForte@2026');
    await page.getByLabel(/Nível Hierárquico/i).selectOption('N3');
    await page.getByLabel(/2º Fator \(2FA\)/i).selectOption('EMAIL');
    const btnCriar = page.getByRole('button', { name: 'Criar Conta e Entrar' });
    await btnCriar.scrollIntoViewIfNeeded();
    await btnCriar.click();
    await expect(page.getByRole('button', { name: /Sair da conta Gestor Teste E2E/i })).toBeVisible();

    // 3. Logout e Login Local com desafio 2FA por E-mail
    await page.getByRole('button', { name: /Sair da conta Gestor Teste E2E/i }).click();
    await page.getByRole('button', { name: /Entrar ou Criar Conta Agora/i }).click();
    await page.getByLabel(/E-mail corporativo/i).fill(emailNovo);
    await page.getByLabel(/^Senha/i).fill('SenhaForte@2026');
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();

    await expect(page.getByLabel(/Código 2FA/i)).toBeVisible();
    await page.getByRole('button', { name: /Enviar E-mail/i }).click();
    const alertText = await page.getByRole('status').innerText();
    const otpMatch = alertText.match(/Dev OTP:\s*(\d{6})/);
    expect(otpMatch).not.toBeNull();
    await page.getByLabel(/Código 2FA/i).fill(otpMatch![1]);
    await page.getByRole('button', { name: /Validar 2FA e Entrar/i }).click();
    await expect(page.getByRole('button', { name: /Sair da conta Gestor Teste E2E/i })).toBeVisible();

    // 4. Logout e Login via SSO GitHub
    await page.getByRole('button', { name: /Sair da conta Gestor Teste E2E/i }).click();
    await page.getByRole('button', { name: /Entrar ou Criar Conta Agora/i }).click();
    await page.getByRole('button', { name: 'GitHub', exact: true }).click();
    await expect(page.getByRole('button', { name: /Sair da conta Usuário GITHUB/i })).toBeVisible();

    // 5. Dashboard Executivo: indicadores, troca de plantas, override e relatório CSV
    await expect(page.getByRole('heading', { name: /Painel Executivo/i })).toBeVisible();
    await page.waitForTimeout(2500);
    await page.waitForTimeout(2500);
    await page.getByLabel('Selecionar planta industrial').selectOption('2');
    await expect(page.getByText(/Unidade Industrial Beta/i)).toBeVisible();
    await page.waitForTimeout(2500);
    await page.getByLabel('Selecionar planta industrial').selectOption('4');
    await expect(page.getByText(/Unidade Industrial Delta/i)).toBeVisible();
    await page.waitForTimeout(2500);
    await page.getByRole('button', { name: /Exportar Relatório CSV/i }).click();
    await page.waitForTimeout(2500);
    await page.getByLabel('Selecionar planta industrial').selectOption('4');
    await expect(page.getByText(/Unidade Industrial Delta/i)).toBeVisible();
    await page.waitForTimeout(2500);
    await page.getByRole('button', { name: /Exportar Relatório CSV/i }).click();
    await page.getByRole('button', { name: /Override/i }).first().click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.waitForTimeout(2000);
    await page.waitForTimeout(2000);
    await page.getByRole('button', { name: 'Fechar' }).click();

    // 6. Rituais (N1-N5): paginação + link público com domínio + criar nova reunião
    await page.getByRole('link', { name: 'Rituais' }).click();
    await expect(page.getByRole('heading', { name: /Iniciar Novo Ritual/i })).toBeVisible();
    await page.getByRole('button', { name: 'Próxima página' }).click();
    await expect(page.getByText('Página 2')).toBeVisible();
    await page.getByLabel(/Domínio do Link Público/i).fill('https://crdigital.empresa.com');
    await page.getByRole('button', { name: /Criar e Copiar Link Público/i }).click();
    await expect(page.getByText(/https:\/\/crdigital\.empresa\.com\/reunioes\//i)).toBeVisible();
    await page.waitForTimeout(2000);
    await page.getByRole('button', { name: /Entrar na Sala #/i }).click();

    // 7. Sala de Reunião (War Room estilo Teams): cronômetro + múltiplos usuários + 4 abas + tradução EN/ES para diretores + encerrar
    await expect(page.getByRole('heading', { name: /Sala de Reunião #/i })).toBeVisible();
    const salaUrl = page.url();
    await page.getByRole('button', { name: /Convidar \(Copiar Link\)/i }).click();
    await page.getByRole('button', { name: 'Iniciar cronômetro' }).click();
    // Valida confirmação ao tentar voltar com cronômetro ativo e ao tentar sair da conta na sala
    await page.getByRole('button', { name: /Voltar para Rituais/i }).click();
    await expect(page.getByRole('dialog', { name: /Sair da Sala de Reunião\?/i })).toBeVisible();
    await page.getByRole('button', { name: 'Continuar na Sala' }).click();

    await page.getByRole('button', { name: /Sair da conta/i }).click();
    await expect(page.getByRole('dialog', { name: /Confirmar saída da sessão\?/i })).toBeVisible();
    await page.getByRole('button', { name: 'Continuar na sessão' }).click();

    await page.getByRole('button', { name: 'Pausar cronômetro' }).click();

    // Segundo participante (Diretor via Google SSO) entra na mesma sala pelo link público
    const diretorCtx = await browser.newContext();
    const diretorPage = await diretorCtx.newPage();
    await diretorPage.goto(salaUrl);
    await diretorPage.getByRole('button', { name: /Entrar ou Criar Conta Agora/i }).click();
    await diretorPage.getByRole('button', { name: 'Google', exact: true }).click();
    await expect(diretorPage.getByRole('heading', { name: /Sala de Reunião #/i })).toBeVisible();
    await diretorPage.getByRole('tab', { name: /Presença/i }).click();
    await expect(diretorPage.getByRole('heading', { name: /Lista de Presença/i })).toBeVisible();
    await diretorPage.waitForTimeout(1200);
    await diretorCtx.close();

    await page.getByRole('tab', { name: /Presença/i }).click();
    await page.getByRole('button', { name: /Sim|Não/ }).first().click();
    await page.waitForTimeout(1500);
    await page.getByRole('tab', { name: /KPIs, PIAPs/i }).click();
    await page.waitForTimeout(1500);
    await page.getByRole('tab', { name: /Ata & Transcrição/i }).click();
    await page.getByLabel(/Transcrição da pauta/i).fill('Linha 2 sem desvios de segurança e OEE em 88%.');
    await page.getByRole('button', { name: /Gerar Síntese e Traduzir/i }).click();
    await expect(page.getByText(/EN-US:/i)).toBeVisible();
    await expect(page.getByText(/ES-ES:/i)).toBeVisible();
    await page.waitForTimeout(2000);
    await page.getByRole('button', { name: /Encerrar Reunião/i }).click();
    await expect(page.getByText(/Reunião encerrada com sucesso/i)).toBeVisible();
    await page.waitForTimeout(1500);

    // 8. PIAPS: métricas, busca, detalhes e relatórios
    await page.getByRole('link', { name: 'PIAPS' }).click();
    await expect(page.getByRole('heading', { name: /Anomalias Operacionais/i })).toBeVisible();
    await page.waitForTimeout(700);
    await page.getByLabel('Buscar PIAPs por texto').fill('a');
    await page.getByRole('button', { name: /Relatório \(\.md\)/i }).click();
    await page.getByRole('button', { name: 'Detalhes' }).first().click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.waitForTimeout(600);
    await page.getByRole('button', { name: 'Fechar' }).click();

    // 9. Página Como Usar + Tema Escuro + Auditoria WCAG
    await page.getByRole('link', { name: 'Como Usar' }).click();
    await expect(page.getByRole('heading', { name: /Como Usar o CR Digital/i })).toBeVisible();
    await page.getByRole('button', { name: /Alternar para tema escuro/i }).click();
    await expect(page.getByRole('button', { name: /Alternar para tema claro/i })).toHaveAttribute('aria-pressed', 'true');
    await page.waitForTimeout(1500);

    const accessibilityResults = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa'])
      .analyze();
    expect(accessibilityResults.violations).toEqual([]);

    // 10. Header/Footer fixos e clique no logo retorna para Home Dashboard
    await expect(page.getByRole('contentinfo')).toBeVisible();
    await page.getByRole('link', { name: 'Ir para a Home Dashboard' }).click();
    await expect(page.getByRole('heading', { name: /Painel Executivo/i })).toBeVisible();
  });
});
