import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SemaforoBadge } from './components/ui/SemaforoBadge';
import { AuthModal } from './features/auth/AuthModal';

describe('Acessibilidade e Componentes CR Digital', () => {
  it('renderiza SemaforoBadge com texto e aria-label sem depender apenas de cor', () => {
    render(<SemaforoBadge semaforo="VERMELHO" />);
    expect(screen.getByText('CRÍTICO')).toBeInTheDocument();
    expect(screen.getByLabelText('Status: Crítico (Vermelho)')).toBeInTheDocument();
  });

  it('renderiza AuthModal acessível com role="dialog" e botões SSO', () => {
    render(<AuthModal open={true} onClose={() => {}} />);
    expect(screen.getByRole('dialog')).toHaveAttribute('aria-modal', 'true');
    expect(screen.getByRole('button', { name: /SAML/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Google/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /GitHub/i })).toBeInTheDocument();
  });
});
