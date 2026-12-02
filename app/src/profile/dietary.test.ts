import { describe, expect, it } from 'vitest';
import { DIET_LABELS, allergensFromSpeech, allergiesSummary, withAllergy } from './dietary';

describe('withAllergy', () => {
  it('agrega la alergia y conserva el orden de las categorías', () => {
    expect(withAllergy(['mani'], 'gluten', true)).toEqual(['gluten', 'mani']);
  });

  it('quita la alergia desmarcada', () => {
    expect(withAllergy(['gluten', 'mani'], 'gluten', false)).toEqual(['mani']);
  });

  it('no duplica una alergia ya marcada', () => {
    expect(withAllergy(['mani'], 'mani', true)).toEqual(['mani']);
  });
});

describe('DIET_LABELS', () => {
  it('usa solo las dietas que existen en los datos de los perfiles', () => {
    expect(Object.keys(DIET_LABELS).sort()).toEqual(['omnivora', 'vegetariana']);
  });
});

describe('alérgenos dichos por voz (CA-23.3)', () => {
  it.each([
    ['cacahuate', ['mani']],
    ['el maní', ['mani']],
    ['los mariscos', ['mariscos']],
    ['frutos secos', ['frutos_secos']],
    ['nueces', ['frutos_secos']],
    ['la lactosa', ['leche']],
    ['el maní y el gluten', ['gluten', 'mani']],
  ])('«%s» se reconoce con el diccionario del validador', (spoken, expected) => {
    expect(allergensFromSpeech(spoken)).toEqual(expected);
  });

  it('«leche de soya» es soya, no leche', () => {
    expect(allergensFromSpeech('la leche de soya')).toEqual(['soya']);
  });

  it('un alérgeno desconocido no marca nada', () => {
    expect(allergensFromSpeech('chocolate')).toEqual([]);
  });

  it('resume la lista resultante', () => {
    expect(allergiesSummary(['leche', 'mani'])).toBe('Evitas: leche y maní.');
    expect(allergiesSummary([])).toBe('No tienes alergias marcadas.');
  });
});
