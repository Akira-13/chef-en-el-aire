import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it } from 'vitest';
import { ICON_NAMES, Icon, strokeWidthFor } from './icons';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

async function render(element: React.ReactElement): Promise<SVGSVGElement> {
  const container = document.createElement('div');
  await act(async () => createRoot(container).render(element));
  return container.querySelector('svg') as SVGSVGElement;
}

describe('Icon', () => {
  it('cada ícono dibuja al menos una forma y es decorativo (RF-27)', async () => {
    for (const name of ICON_NAMES) {
      const svg = await render(<Icon name={name} />);
      expect(svg.getAttribute('aria-hidden'), name).toBe('true');
      expect(svg.childElementCount, name).toBeGreaterThan(0);
    }
  });

  it('toma el color del texto para respetar el alto contraste (RNF-07)', async () => {
    const svg = await render(<Icon name="mic" />);
    expect(svg.getAttribute('stroke')).toBe('currentColor');
    expect(svg.getAttribute('fill')).toBe('none');
  });

  it('el tamaño por defecto es 24 y se puede cambiar', async () => {
    expect((await render(<Icon name="mic" />)).getAttribute('width')).toBe('24');
    expect((await render(<Icon name="mic" size={56} />)).getAttribute('height')).toBe('56');
  });

  it('el trazo se ajusta al tamaño', () => {
    expect(strokeWidthFor(16)).toBe(1.5);
    expect(strokeWidthFor(24)).toBe(2);
    expect(strokeWidthFor(64)).toBe(2.5);
  });

  it('la estrella se puede rellenar', async () => {
    expect((await render(<Icon name="star" filled />)).getAttribute('fill')).toBe('currentColor');
  });
});
