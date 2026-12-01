import { describe, expect, it } from 'vitest';
import { ICON_NAMES } from './icons';
import { recipeIcon } from './labels';

describe('recipeIcon', () => {
  it('cada receta de los datos tiene un ícono que existe', () => {
    for (let n = 1; n <= 10; n++) {
      const id = `REC-${String(n).padStart(3, '0')}`;
      expect(ICON_NAMES, id).toContain(recipeIcon(id));
    }
  });

  it('una receta nueva usa un ícono genérico', () => {
    expect(recipeIcon('REC-999')).toBe('utensils');
  });
});
