import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeSeasoningMultiplier,
  roundPracticalAmount,
  scaleIngredient,
  evaluateBowlCapacity,
  adjustStepDurationForScale,
  rescaleRecipe,
} from './scaling';
import type { ConvertedRecipe, RecipeIngredient, RecipeStep } from '../../src/shared/types';

function makeSampleRecipe(): ConvertedRecipe {
  return {
    title: 'Spezzatino con Patate',
    description: 'Ricetta di prova',
    sourceUrl: 'https://example.com/spezzatino',
    sourceDomain: 'example.com',
    category: 'Piatti principali',
    difficulty: 'easy',
    originalServings: 4,
    targetServings: 4,
    appliedMultiplier: 1.0,
    prepTimeMin: 15,
    cookTimeMin: 45,
    totalTimeMin: 60,
    coverImageUrl: null,
    nutrition: { kcal: 420, proteine: 32, carboidrati: 28, grassi: 18 },
    ingredients: [
      {
        id: 'ing-beef',
        name: 'Polpa di manzo a cubetti',
        originalAmount: 600,
        amount: 600,
        unit: 'g',
        isSeasoning: false,
        weighInBowl: true,
      },
      {
        id: 'ing-potatoes',
        name: 'Patate a pasta gialla',
        originalAmount: 400,
        amount: 400,
        unit: 'g',
        isSeasoning: false,
        weighInBowl: true,
      },
      {
        id: 'ing-oil',
        name: 'Olio extravergine d’oliva',
        originalAmount: 40,
        amount: 40,
        unit: 'g',
        isSeasoning: true,
        weighInBowl: true,
      },
    ],
    steps: [
      {
        id: 's1',
        stepNumber: 1,
        instruction: 'Soffriggere',
        program: 'rosolare',
        durationSec: 300,
        temperatureC: 130,
        speed: null,
        reverse: false,
        useBladeCover: false,
      },
    ],
    proposedChanges: [],
    bowlCapacity: evaluateBowlCapacity([
      {
        id: 'ing-beef',
        name: 'Polpa di manzo a cubetti',
        originalAmount: 600,
        amount: 600,
        unit: 'g',
        isSeasoning: false,
        weighInBowl: true,
      },
    ]),
  };
}

test('seasoning multiplier is non-linear and capped between 1.2x and 1.3x for 1.5x scaling', () => {
  const m = computeSeasoningMultiplier(1.5);
  assert.ok(m >= 1.2 && m <= 1.3, `Expected 1.2..1.3, got ${m}`);
  assert.equal(computeSeasoningMultiplier(1.0), 1.0);
});

test('practical rounding rounds eggs to nearest integer and weights to 5g/10g', () => {
  assert.equal(roundPracticalAmount(4.4, 'pz', 'Uova medie'), 4);
  assert.equal(roundPracticalAmount(4.6, 'pz', 'Uova'), 5);
  assert.equal(roundPracticalAmount(373, 'g', 'Riso Carnaroli'), 370);
  assert.equal(roundPracticalAmount(376, 'g', 'Riso Carnaroli'), 380);
  assert.equal(roundPracticalAmount(43, 'g', 'Burro'), 45);
  assert.equal(roundPracticalAmount(22, 'g', 'Olio EVO'), 20);
});

test('scaleIngredient applies 1.5x to main ingredients and <=1.3x to seasonings', () => {
  const beef: RecipeIngredient = {
    id: '1',
    name: 'Polpa di manzo a cubetti',
    originalAmount: 600,
    amount: 600,
    unit: 'g',
    isSeasoning: false,
    weighInBowl: true,
  };
  const oil: RecipeIngredient = {
    id: '2',
    name: 'Olio extravergine d’oliva',
    originalAmount: 40,
    amount: 40,
    unit: 'g',
    isSeasoning: true,
    weighInBowl: true,
  };

  const scaledBeef = scaleIngredient(beef, 1.5);
  const scaledOil = scaleIngredient(oil, 1.5);

  assert.equal(scaledBeef.amount, 900);
  assert.equal(scaledOil.amount, 50); // 40 * 1.25 = 50 (not 60!)
});

test('evaluateBowlCapacity flags rice/pasta over 500g and total volume over 3000ml', () => {
  const overloaded: RecipeIngredient[] = [
    { id: '1', name: 'Riso Carnaroli', originalAmount: 400, amount: 600, unit: 'g', isSeasoning: false, weighInBowl: true },
    { id: '2', name: 'Brodo vegetale', originalAmount: 1600, amount: 2400, unit: 'ml', isSeasoning: false, weighInBowl: true },
  ];
  const report = evaluateBowlCapacity(overloaded);
  assert.equal(report.status, 'exceeded');
  assert.equal(report.dryRiceOrPastaGrams, 600);
  assert.ok(report.warnings.some((w) => w.includes('500 g')));
  assert.ok(report.warnings.some((w) => w.includes('3000 ml')));
});

test('evaluateBowlCapacity does not misclassify patate a pasta gialla as dry pasta', () => {
  const stew: RecipeIngredient[] = [
    { id: '1', name: 'Patate a pasta gialla a cubetti', originalAmount: 450, amount: 680, unit: 'g', isSeasoning: false, weighInBowl: true },
    { id: '2', name: 'Polpa di manzo a cubetti', originalAmount: 600, amount: 900, unit: 'g', isSeasoning: false, weighInBowl: true },
    { id: '3', name: 'Brodo di carne', originalAmount: 350, amount: 520, unit: 'ml', isSeasoning: false, weighInBowl: true },
  ];
  const report = evaluateBowlCapacity(stew);
  assert.equal(report.dryRiceOrPastaGrams, 0);
  assert.equal(report.status, 'ok');
});

test('adjustStepDurationForScale extends rosolare and cuocere times when scaling up', () => {
  const soffritto: RecipeStep = {
    id: 's1',
    stepNumber: 1,
    instruction: 'Soffriggere la cipolla',
    program: 'rosolare',
    durationSec: 300,
    temperatureC: 130,
    speed: null,
    reverse: false,
    useBladeCover: false,
  };
  const boiling: RecipeStep = {
    id: 's2',
    stepNumber: 2,
    instruction: 'Cuocere il brodo',
    program: 'cuocere',
    durationSec: 600,
    temperatureC: 100,
    speed: null,
    reverse: false,
    useBladeCover: false,
  };

  const oven: RecipeStep = {
    id: 's3',
    stepNumber: 3,
    instruction: 'Cuocere in forno statico a 180°C per 40 minuti',
    program: 'external',
    durationSec: 2400,
    temperatureC: 180,
    speed: null,
    reverse: false,
    useBladeCover: false,
  };

  assert.equal(adjustStepDurationForScale(soffritto, 1.0, 1.5), 390);
  assert.equal(adjustStepDurationForScale(boiling, 1.0, 1.5), 750);
  assert.equal(adjustStepDurationForScale(oven, 1.0, 1.5), 2400);
});

test('rescaleRecipe recalculates ingredients, multiplier, and step duration when changing targetServings', () => {
  const base = makeSampleRecipe();
  const forSix = rescaleRecipe(base, { targetServings: 6 });
  assert.equal(forSix.targetServings, 6);
  assert.equal(forSix.appliedMultiplier, 1.5);
  assert.equal(forSix.ingredients[0].amount, 900);
  assert.equal(forSix.ingredients[1].amount, 600);
  assert.equal(forSix.ingredients[2].amount, 50); // seasoning capped
  assert.equal(forSix.steps[0].durationSec, 390); // rosolare +90s

  const forTwo = rescaleRecipe(forSix, { targetServings: 2 });
  assert.equal(forTwo.targetServings, 2);
  assert.equal(forTwo.appliedMultiplier, 0.5);
  assert.equal(forTwo.ingredients[0].amount, 300);
  assert.equal(forTwo.ingredients[1].amount, 200);
  assert.equal(forTwo.ingredients[2].amount, 20);
  assert.equal(forTwo.steps[0].durationSec, 300); // back down -90s
});

test('rescaleRecipe proportionally scales entire recipe when a single ingredient amount is changed', () => {
  const base = makeSampleRecipe();
  // User has 450g of beef instead of 600g -> 0.75x -> 3 servings, potatoes 300g, oil 30g
  const rescaled = rescaleRecipe(base, {
    anchorIngredientId: 'ing-beef',
    anchorAmount: 450,
  });
  assert.equal(rescaled.appliedMultiplier, 0.75);
  assert.equal(rescaled.targetServings, 3);
  assert.equal(rescaled.ingredients[0].amount, 450); // exact anchored value kept
  assert.equal(rescaled.ingredients[1].amount, 300);
  assert.equal(rescaled.ingredients[2].amount, 30);

  // User changes beef to 750g (1.25x -> 5 servings)
  const scaledUp = rescaleRecipe(rescaled, {
    anchorIngredientId: 'ing-beef',
    anchorAmount: 750,
  });
  assert.equal(scaledUp.appliedMultiplier, 1.25);
  assert.equal(scaledUp.targetServings, 5);
  assert.equal(scaledUp.ingredients[0].amount, 750);
  assert.equal(scaledUp.ingredients[1].amount, 500);
});

test('rescaleRecipe handles anchoring on a newly added ingredient with originalAmount null', () => {
  const base = makeSampleRecipe();
  base.appliedMultiplier = 1.5;
  base.targetServings = 6;
  base.ingredients.push({
    id: 'ing-new',
    name: 'Carote',
    originalAmount: null,
    amount: 150,
    unit: 'g',
    isSeasoning: false,
    weighInBowl: true,
  });

  // Inferred base is 150 / 1.5 = 100g -> changing to 200g gives 2.0x
  const rescaled = rescaleRecipe(base, {
    anchorIngredientId: 'ing-new',
    anchorAmount: 200,
  });
  assert.equal(rescaled.appliedMultiplier, 2.0);
  assert.equal(rescaled.targetServings, 8);
  assert.equal(rescaled.ingredients.find((i) => i.id === 'ing-new')?.amount, 200);
  assert.equal(rescaled.ingredients.find((i) => i.id === 'ing-new')?.originalAmount, 100);
  assert.equal(rescaled.ingredients.find((i) => i.id === 'ing-beef')?.amount, 1200);
});
