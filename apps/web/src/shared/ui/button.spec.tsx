import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Button } from './button';

describe('Button', () => {
  it('renders a button with the look of a main action by default', () => {
    render(<Button>Zarezerwuj</Button>);

    const button = screen.getByRole('button', { name: 'Zarezerwuj' });
    expect(button).toHaveAttribute('data-variant', 'default');
    expect(button).toHaveClass('bg-cta', 'text-cta-ink', 'min-h-12');
  });

  it('gives a link the look of a button with asChild, without nesting a button', () => {
    render(
      <Button asChild variant="outline" size="sm">
        <a href="/window">Okno ładowania</a>
      </Button>,
    );

    const link = screen.getByRole('link', { name: 'Okno ładowania' });
    expect(link).toHaveAttribute('href', '/window');
    expect(link).toHaveClass('border-line', 'min-h-11');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('lets a class from the caller replace a conflicting one, also for design colours', () => {
    render(<Button className="bg-hero px-8">Zarezerwuj</Button>);

    const button = screen.getByRole('button');
    expect(button).toHaveClass('bg-hero', 'px-8');
    expect(button).not.toHaveClass('bg-cta');
    expect(button).not.toHaveClass('px-5');
  });
});
