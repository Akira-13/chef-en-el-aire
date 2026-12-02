import { describe, expect, it } from 'vitest';
import type { Command } from '@chef/shared';
import { parseCommand } from './parseCommand';

describe('parseCommand (CA-13.1)', () => {
  const cases: [string, Command][] = [
    ['siguiente', { type: 'next' }],
    ['Adelante', { type: 'next' }],
    ['anterior', { type: 'previous' }],
    ['atrás', { type: 'previous' }],
    ['repite', { type: 'repeat' }],
    ['repetir', { type: 'repeat' }],
    ['pausa', { type: 'pause' }],
    ['continúa', { type: 'resume' }],
    ['sigue', { type: 'resume' }],
    ['inicia temporizador', { type: 'startTimer' }],
    ['inicia el temporizador del arroz', { type: 'startTimer', name: 'arroz' }],
    ['Inicia el temporizador de la papa', { type: 'startTimer', name: 'papa' }],
    ['detén el temporizador', { type: 'stopTimer' }],
    ['para el temporizador de huevos', { type: 'stopTimer', name: 'huevos' }],
    ['¿cuánto falta?', { type: 'queryTimer' }],
    ['¿Cuánto falta del arroz?', { type: 'queryTimer', name: 'arroz' }],
    ['explícame', { type: 'explain' }],
    ['ayuda', { type: 'help' }],
    ['¿dónde estoy?', { type: 'whereAmI' }],
    ['confirmo', { type: 'confirm' }],
    ['cancela', { type: 'cancel' }],
    ['listo', { type: 'dismissAlert' }],
    ['saltar', { type: 'skip' }],
    ['sustituye la mantequilla', { type: 'substitute', ingredient: 'mantequilla' }],
    ['apaga la cámara', { type: 'cameraOff' }],
    ['enciende la camara', { type: 'cameraOn' }],
    ['bloquea gestos', { type: 'lockGestures' }],
    ['bloquea los gestos por 60 segundos', { type: 'lockGestures', seconds: 60 }],
    ['me gustó', { type: 'rate', value: 'up' }],
    ['no me gustó', { type: 'rate', value: 'down' }],
    ['estoy nervioso', { type: 'feeling', feeling: 'nervous' }],
    ['estoy nerviosa', { type: 'feeling', feeling: 'nervous' }],
    ['estoy cansada', { type: 'feeling', feeling: 'tired' }],
    ['busca lomo saltado', { type: 'search', query: 'lomo saltado' }],
    ['desactiva temporizador cebolla', { type: 'stopTimer', name: 'cebolla' }],
    ['apaga el temporizador', { type: 'stopTimer' }],
    ['cancela el temporizador del arroz', { type: 'stopTimer', name: 'arroz' }],
    ['quita el temporizador', { type: 'stopTimer' }],
    ['activa el temporizador', { type: 'startTimer' }],
    ['comienza el temporizador de la pasta', { type: 'startTimer', name: 'pasta' }],
    ['apaga la alarma', { type: 'dismissAlert' }],
    ['cancela', { type: 'cancel' }],
    ['apaga la cámara', { type: 'cameraOff' }],
    ['tengo arroz, huevos y cebolla', { type: 'addPantry', items: ['arroz', 'huevos', 'cebolla'] }],
    // Frase cortada a la mitad: la "y" suelta del final no es parte del ingrediente.
    ['tengo arroz, huevo y', { type: 'addPantry', items: ['arroz', 'huevo'] }],
  ];

  it.each(cases)('"%s"', (text, expected) => {
    expect(parseCommand(text)).toEqual(expected);
  });

  it('tolera mayúsculas, tildes y signos', () => {
    expect(parseCommand('¡SIGUIENTE!')).toEqual({ type: 'next' });
    expect(parseCommand('Explicame.')).toEqual({ type: 'explain' });
  });

  it('convierte en pregunta lo que no es un comando, conservando el texto original', () => {
    expect(parseCommand('¿Puedo usar mantequilla?')).toEqual({
      type: 'ask',
      question: '¿Puedo usar mantequilla?',
    });
  });

  it('quita el prefijo «pregunta» de «chef, pregunta: …»', () => {
    expect(parseCommand('pregunta: ¿cuánto tarda el arroz?')).toEqual({
      type: 'ask',
      question: '¿cuánto tarda el arroz?',
    });
    expect(parseCommand('Pregunta cuánto tarda')).toEqual({
      type: 'ask',
      question: 'cuánto tarda',
    });
    expect(parseCommand('pregunto, ¿puedo usar aceite?')).toEqual({
      type: 'ask',
      question: '¿puedo usar aceite?',
    });
  });

  it('no quita «pregunta» cuando no es un prefijo ni cuando es lo único dicho', () => {
    expect(parseCommand('esta pregunta es difícil')).toEqual({
      type: 'ask',
      question: 'esta pregunta es difícil',
    });
    expect(parseCommand('pregunta')).toEqual({ type: 'ask', question: 'pregunta' });
  });

  it('no confunde una pregunta que empieza con una palabra de comando', () => {
    expect(parseCommand('sigue estando caliente la olla')).toMatchObject({ type: 'ask' });
  });

  it('devuelve null para una frase vacía', () => {
    expect(parseCommand('  ¿? ')).toBeNull();
  });
});

describe('porciones por voz (CA-04.2)', () => {
  it.each([
    ['para 2 porciones', 2],
    ['para dos porciones', 2],
    ['para una porción', 1],
    ['Para 12 porciones', 12],
    ['para doce porciones', 12],
  ])('"%s" → %i porciones', (text, servings) => {
    expect(parseCommand(text)).toEqual({ type: 'setServings', servings });
  });

  it('fuera de 1 a 12 no cambia las porciones', () => {
    expect(parseCommand('para 20 porciones')).toMatchObject({ type: 'ask' });
    expect(parseCommand('para 0 porciones')).toMatchObject({ type: 'ask' });
  });

  it('"para" sigue deteniendo el temporizador', () => {
    expect(parseCommand('para el temporizador')).toEqual({ type: 'stopTimer' });
  });
});

describe('abrir la Comunidad y publicar una receta (CA-27.1)', () => {
  it.each([
    ['abre la comunidad', { type: 'openCommunity' }],
    ['ir a la comunidad', { type: 'openCommunity' }],
    ['publica mi receta', { type: 'share' }],
    ['comparte mi receta', { type: 'share' }],
  ] satisfies [string, Command][])('"%s"', (text, expected) => {
    expect(parseCommand(text)).toEqual(expected);
  });
});

describe('aplaudir y comentar por voz (CA-28.2)', () => {
  it.each([
    ['aplaude', { type: 'applaud' }],
    ['aplauso', { type: 'applaud' }],
    ['comenta que me salió rica', { type: 'comment', text: 'me salió rica' }],
    ['comentario: ¡Qué Rico!', { type: 'comment', text: '¡Qué Rico!' }],
    ['Comenta, se ve buenaza', { type: 'comment', text: 'se ve buenaza' }],
  ] satisfies [string, Command][])('"%s"', (text, expected) => {
    expect(parseCommand(text)).toEqual(expected);
  });

  it('"comenta qué rico" es un comentario y no una pregunta al asistente', () => {
    expect(parseCommand('comenta qué rico')).toEqual({ type: 'comment', text: 'qué rico' });
  });
});

describe('compartir el logro (CA-29.2)', () => {
  it.each(['comparte mi logro', 'publícalo'])('"%s"', (text) => {
    expect(parseCommand(text)).toEqual({ type: 'share' });
  });
});

describe('navegación por voz', () => {
  it.each([
    ['ir al inicio', { type: 'goHome' }],
    ['inicio', { type: 'goHome' }],
    ['Pantalla principal', { type: 'goHome' }],
    ['vuelve al inicio', { type: 'goHome' }],
    ['abre mi perfil', { type: 'openProfile' }],
    ['perfil', { type: 'openProfile' }],
    ['ajustes', { type: 'openProfile' }],
    ['llévame a mi perfil', { type: 'openProfile' }],
    ['volver', { type: 'back' }],
    ['regresa', { type: 'back' }],
    ['vuelve atrás', { type: 'back' }],
  ] satisfies [string, Command][])('"%s"', (text, expected) => {
    expect(parseCommand(text)).toEqual(expected);
  });

  it('"siguiente", "anterior" y "atrás" siguen siendo pasos y no navegación', () => {
    expect(parseCommand('siguiente')).toEqual({ type: 'next' });
    expect(parseCommand('anterior')).toEqual({ type: 'previous' });
    expect(parseCommand('atrás')).toEqual({ type: 'previous' });
    expect(parseCommand('atrás paso')).toEqual({ type: 'previous' });
  });
});

describe('recetas por voz', () => {
  it.each([
    'usar original',
    'usa la original',
    'me quedo con la receta original',
    'prefiero la original',
  ])('«%s» descarta la adaptación (cancel)', (phrase) => {
    expect(parseCommand(phrase)).toEqual({ type: 'cancel' });
  });

  it('«usar adaptada» no emite confirm: no debe desbloquear un alérgeno (CA-06.2)', () => {
    expect(parseCommand('usar adaptada')).not.toMatchObject({ type: 'confirm' });
  });

  it.each([
    ['abre el ají de gallina', { type: 'openRecipe', name: 'aji de gallina' }],
    ['quiero hacer lomo saltado', { type: 'openRecipe', name: 'lomo saltado' }],
    ['abre la receta del arroz con pollo', { type: 'openRecipe', name: 'arroz con pollo' }],
    ['abre la primera', { type: 'openRecipe', position: 1 }],
    ['abre la segunda', { type: 'openRecipe', position: 2 }],
    ['quiero hacer la tercera receta', { type: 'openRecipe', position: 3 }],
    ['la segunda', { type: 'openRecipe', position: 2 }],
    ['empieza a cocinar', { type: 'startCooking' }],
    ['cocinar', { type: 'startCooking' }],
    ['vamos', { type: 'startCooking' }],
    ['adapta la receta', { type: 'adapt' }],
    ['adáptala', { type: 'adapt' }],
  ] satisfies [string, Command][])('"%s"', (text, expected) => {
    expect(parseCommand(text)).toEqual(expected);
  });

  it('"abre" sigue abriendo la Comunidad y la cámara, no una receta con ese nombre', () => {
    expect(parseCommand('abre la comunidad')).toEqual({ type: 'openCommunity' });
    expect(parseCommand('vamos a la comunidad')).toEqual({ type: 'openCommunity' });
    expect(parseCommand('abre la cámara')).toEqual({ type: 'cameraOn' });
  });

  it('"empieza" e "inicia" con temporizador siguen siendo el temporizador', () => {
    expect(parseCommand('empieza el temporizador')).toEqual({ type: 'startTimer' });
    expect(parseCommand('inicia el temporizador del arroz')).toEqual({
      type: 'startTimer',
      name: 'arroz',
    });
  });
});

describe('perfil por voz (RF-28)', () => {
  it.each([
    ['me llamo Rosa', { type: 'setName', name: 'Rosa' }],
    ['me llamo rosa maría de la cruz', { type: 'setName', name: 'Rosa María de la Cruz' }],
    ['mi nombre es Diego.', { type: 'setName', name: 'Diego' }],
    ['soy alérgico al maní', { type: 'allergy', action: 'add', allergen: 'mani' }],
    ['soy alérgica a los mariscos', { type: 'allergy', action: 'add', allergen: 'mariscos' }],
    ['no puedo comer huevo', { type: 'allergy', action: 'add', allergen: 'huevo' }],
    ['evito el gluten', { type: 'allergy', action: 'add', allergen: 'gluten' }],
    ['tengo alergia a la leche', { type: 'allergy', action: 'add', allergen: 'leche' }],
    ['ya puedo comer huevo', { type: 'allergy', action: 'remove', allergen: 'huevo' }],
    ['ya no evito el gluten', { type: 'allergy', action: 'remove', allergen: 'gluten' }],
    ['letra más grande', { type: 'setPreference', key: 'fontSize', value: 'up' }],
    ['letra más chica', { type: 'setPreference', key: 'fontSize', value: 'down' }],
    ['letra más pequeña', { type: 'setPreference', key: 'fontSize', value: 'down' }],
    ['alto contraste', { type: 'setPreference', key: 'contrast', value: 'high' }],
    ['contraste normal', { type: 'setPreference', key: 'contrast', value: 'normal' }],
    ['lectura breve', { type: 'setPreference', key: 'verbosity', value: 'breve' }],
    ['lectura detallada', { type: 'setPreference', key: 'verbosity', value: 'detallada' }],
    ['no leas en voz alta', { type: 'setPreference', key: 'speech', value: 'off' }],
    ['lee en voz alta', { type: 'setPreference', key: 'speech', value: 'on' }],
    ['más volumen', { type: 'setPreference', key: 'volume', value: 'up' }],
    ['baja el volumen', { type: 'setPreference', key: 'volume', value: 'down' }],
    ['mi alias es cocinera feliz', { type: 'setAlias', alias: 'cocinera feliz' }],
    ['Mi alias es Chef Ñoño!', { type: 'setAlias', alias: 'Chef Ñoño' }],
    ['borra mis datos', { type: 'profileData', action: 'erase' }],
    ['Borra todos mis datos.', { type: 'profileData', action: 'erase' }],
    ['quiero eliminar los datos de mi perfil', { type: 'profileData', action: 'erase' }],
    ['exporta mis datos', { type: 'profileData', action: 'export' }],
    ['descarga mis datos', { type: 'profileData', action: 'export' }],
    ['olvida que me gusta el picante', { type: 'forget', item: 'me gusta el picante' }],
    ['olvídate de que me costó el paso 4', { type: 'forget', item: 'me costó el paso 4' }],
  ] satisfies [string, Command][])('"%s"', (text, expected) => {
    expect(parseCommand(text)).toEqual(expected);
  });

  it('"tengo …" sigue siendo la despensa si no habla de alergias', () => {
    expect(parseCommand('tengo arroz y huevos')).toEqual({
      type: 'addPantry',
      items: ['arroz', 'huevos'],
    });
  });

  it('"borra" con temporizador sigue siendo el temporizador', () => {
    expect(parseCommand('borra el temporizador')).toMatchObject({ type: 'stopTimer' });
  });

  it('una pregunta sigue siendo pregunta', () => {
    expect(parseCommand('¿cuánto aceite le pongo?')).toMatchObject({ type: 'ask' });
    expect(parseCommand('¿qué es el alto contraste?')).toMatchObject({ type: 'ask' });
  });
});
