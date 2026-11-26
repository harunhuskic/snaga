import { describe, expect, it } from 'vitest';
import { mealPlanSchema, profileSchema, recipeFood } from './domain';
import { allowedRecipe, batchRemaining, curatedRecipes, generateWeek, groceryList, plannedLog, planTotals, portionGrams, resizedPortion, unknownAllergies } from './meal-planner';

const profile = profileSchema.parse({ id:'profile',name:'Test',lang:'en',age:30,height:175,weight:80,sex:'male',goals:['maintain'],activity:'moderate',experience:'beginner',days:3,minutes:45,location:'gym',equipment:['bodyweight'],restrictions:'',allergies:'',dislikes:'',diet:'mixed',budget:80,meals:3,cookingMinutes:90,usualFoods:'',specialNutrition:false,manualCalories:2400,manualProtein:130 });
const recipe = curatedRecipes()[0].recipe;
const plan = mealPlanSchema.parse({ id:'plan:test',date:'2026-11-26',meal:'breakfast',recipe,grams:280,batchId:'batch:test',batchGrams:560,cookDate:'2026-11-26' });

describe('weekly meal planning', () => {
  it('expands a batch once when increasing portions and retains leftovers when shrinking', () => {
    const next={...plan,id:'next',date:'2026-11-27'};
    const resized=resizedPortion(plan,400,[plan,next]);
    expect(resized.every(p=>p.batchGrams===680)).toBe(true);
    expect(batchRemaining(resized[0],resized)).toBe(0);
    expect(resizedPortion(resized[0],400,resized)).toEqual(resized);
    const smaller=resizedPortion(resized[0],200,resized);
    expect(batchRemaining(smaller[0],smaller)).toBe(200);
    expect(groceryList(resized)).toEqual(groceryList(smaller));
    expect(()=>resizedPortion(plan,NaN,[plan])).toThrow();
  });
  it('finishes a partial generation using the saved batch snapshot', () => {
    const week=generateWeek('2026-11-26',profile,[]);
    const first=week[0];
    const override={...first.recipe.ingredients[0].food,pricePerKg:100,calories:1};
    const remainder=generateWeek('2026-11-26',profile,[override],[first]);
    const paired=remainder.find(p=>p.batchId===first.batchId)!;
    expect(paired.recipe).toEqual(first.recipe);
    expect(paired.batchGrams).toBe(first.batchGrams);
    expect(batchRemaining(first,[first,paired])).toBe(0);
  });
  it('counts one cooking batch once across days, not each portion', () => {
    const next = {...plan,id:'next',date:'2026-11-27'};
    const once = groceryList([plan]);
    expect(groceryList([plan,next])).toEqual(once);
    expect(batchRemaining(plan,[plan,next])).toBe(0);
    expect(groceryList([plan,{...next,batchId:'second'}])[0].grams).toBe(once[0].grams*2);
  });
  it('uses current BAM price overrides without mutating recipe snapshots', () => {
    const food=recipe.ingredients[0].food;
    const groceries=groceryList([plan],[{...food,pricePerKg:10}]);
    const item=groceries.find(i=>i.food.id===food.id)!;
    expect(item.cost).toBeCloseTo(item.grams/1000*10);
    expect(recipe.ingredients[0].food.pricePerKg).not.toBe(10);
    expect(groceryList([plan],[{...food,pricePerKg:null}]).find(i=>i.food.id===food.id)!.cost).toBeNull();
  });
  it('scales cooked portions and totals rather than treating dry grams as cooked', () => {
    const food=recipeFood(recipe);
    const grams=portionGrams(recipe,400);
    expect(food.calories*grams/100).toBeCloseTo(400,-1);
    expect(portionGrams(recipe,100000)).toBe(1000);
    expect(planTotals([plan,{...plan,id:'second'}]).calories).toBeCloseTo(food.calories*560/100);
  });
  it('fails closed for unrecognized allergies and respects aliases, dislikes and diets', () => {
    expect(unknownAllergies({...profile,allergies:'celery'})).toBe(true);
    expect(generateWeek('2026-11-26',{...profile,allergies:'celery'},[])).toEqual([]);
    expect(allowedRecipe(recipe,{...profile,allergies:'mlijeko'})).toBe(false);
    expect(allowedRecipe(recipe,{...profile,dislikes:'banana'})).toBe(false);
    const chicken=curatedRecipes().find(r=>r.recipe.id==='weekly:chicken')!.recipe;
    expect(allowedRecipe(chicken,{...profile,diet:'vegetarian'})).toBe(false);
    expect(allowedRecipe(chicken,{...profile,diet:'halal'})).toBe(false);
  });
  it('makes deterministic retry-safe IDs and preserves existing planned dates', () => {
    const week=generateWeek('2026-11-26',profile,[]);
    expect(week).toHaveLength(21);
    expect(generateWeek('2026-11-26',profile,[])).toEqual(week);
    expect(generateWeek('2026-11-26',profile,[],week)).toEqual([]);
    expect(generateWeek('2026-11-26',profile,[],[plan]).every(p=>p.date!==plan.date)).toBe(true);
    expect(new Set(week.map(p=>p.id)).size).toBe(21);
    week.forEach(p=>expect(mealPlanSchema.safeParse(p).success).toBe(true));
    expect(week.filter(p=>p.date==='2026-11-27').every(p=>p.cookDate==='2026-11-26')).toBe(true);
  });
  it('respects daily cooking time and does not invent a feasible plan', () => {
    expect(generateWeek('2026-11-26',{...profile,meals:8,cookingMinutes:5},[])).toEqual([]);
    const p={...profile,cookingMinutes:30};
    const week=generateWeek('2026-11-26',p,[]);
    const minutes=week.filter(row=>row.date==='2026-11-26').reduce((sum,row)=>sum+curatedRecipes().find(r=>r.recipe.id===row.recipe.id)!.minutes,0);
    expect(minutes).toBeLessThanOrEqual(30);
  });
  it('logs a stable cooked-food snapshot id that can be deduplicated on retries', () => {
    const first=plannedLog(plan), retry=plannedLog(plan);
    expect(retry).toEqual(first);
    expect(first.food).toEqual(recipeFood(recipe));
    const map=new Map([first,retry].map(log=>[log.id,log]));
    expect(map.size).toBe(1);
    expect(first.grams).toBe(280);
  });
});
