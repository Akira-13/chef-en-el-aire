import { describe, expect, it } from 'vitest';
import { findLearnedItem, type LearnedItem } from './learned';

const item = (key: string, label: string): LearnedItem => ({ key, label, origin: 'de tu uso' });
const items = [
  item('likes:picante', 'Te gusta: picante'),
  item('acceptedSubstitutions:leche|leche de almendra', 'Cambias leche por leche de almendra'),
  item('difficultSteps:REC-001#4', 'Te costó el paso 4 de Ají de gallina'),
  item('lastFeeling', 'Lo inferí: te noté confundido'),
];

describe('«olvida que…» por voz (CA-25.2)', () => {
  it.each([
    ['me gusta el picante', 'likes:picante'],
    ['me costó el paso 4 del ají de gallina', 'difficultSteps:REC-001#4'],
    ['estaba confundida', 'lastFeeling'],
  ])('«%s» encuentra su dato', (spoken, key) => {
    expect(findLearnedItem(items, spoken)).toEqual({
      kind: 'found',
      item: expect.objectContaining({ key }),
    });
  });

  it('si no nombra ningún dato no borra nada', () => {
    expect(findLearnedItem(items, 'que vivo en Lima')).toEqual({ kind: 'none' });
  });

  it('si dos datos empatan pide más detalle', () => {
    const twins = [
      item('likes:arroz', 'Te gusta: arroz'),
      item('dislikes:arroz', 'No te gusta: arroz'),
    ];
    expect(findLearnedItem(twins, 'el arroz')).toMatchObject({ kind: 'ambiguous' });
  });
});
