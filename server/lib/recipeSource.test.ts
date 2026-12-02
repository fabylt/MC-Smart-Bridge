import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectRecipeSourceKind,
  looksLikeExternalOffDeviceStep,
} from './recipeSource';

test('detectRecipeSourceKind detects monsieur-cuisine.com URLs as native MC Smart', () => {
  assert.equal(
    detectRecipeSourceKind(
      'Torta di mele semplice',
      'https://www.monsieur-cuisine.com/it/ricetta/torta-di-mele',
      'monsieur-cuisine.com'
    ),
    'mc_smart_native'
  );
});

test('detectRecipeSourceKind detects native Monsieur Cuisine Smart text recipes', () => {
  const mcRecipe = `Torta di mele con Monsieur Cuisine Smart
Ingredienti: 3 mele, 200 g farina, 3 uova.
Procedimento:
1. Inserire la farfalla nel boccale e montare 3 min / vel. 4.
2. Impostare Cottura personalizzata 5 min / 100°C / vel. 1 antiorario.
3. Spennellare con latte e cuocere in forno statico a 180°C per 40 minuti.`;

  assert.equal(detectRecipeSourceKind(mcRecipe, null, null), 'mc_smart_native');
});

test('detectRecipeSourceKind detects Bimby / Thermomix recipes as needing conversion', () => {
  const bimbyRecipe = `Risotto ai funghi Bimby TM6
1. Mettere cipolla e olio nel boccale: 3 min / 120°C / vel. 1.
2. Aggiungere il riso: 3 min / 120°C / antiorario vel. cucchiaio.
3. Cuocere 15 min / Varoma / antiorario vel. soft.`;

  assert.equal(detectRecipeSourceKind(bimbyRecipe, null, null), 'convert_needed');
});

test('detectRecipeSourceKind returns unknown for generic traditional recipes', () => {
  const tradRecipe = `Lasagne al forno tradizionali
Preparare il ragù in pentola per 2 ore, poi assemblare in teglia e cuocere in forno a 180°C per 30 minuti.`;

  assert.equal(detectRecipeSourceKind(tradRecipe, null, null), 'unknown');
});

test('looksLikeExternalOffDeviceStep identifies oven baking and brushing without false positives on MC steps', () => {
  assert.equal(
    looksLikeExternalOffDeviceStep(
      'Cuocere in forno statico preriscaldato a 180°C per 40 minuti.',
      180
    ),
    true
  );
  assert.equal(
    looksLikeExternalOffDeviceStep(
      'Spennellare la superficie della torta con latte e cospargere con zucchero di canna.',
      null
    ),
    true
  );
  assert.equal(
    looksLikeExternalOffDeviceStep(
      'Inserire la farfalla nel boccale e montare le uova a velocità 4 per 3 minuti.',
      null
    ),
    false
  );
  assert.equal(
    looksLikeExternalOffDeviceStep(
      'Rosolare la cipolla nel boccale a 120°C per 3 minuti.',
      120
    ),
    false
  );
});
