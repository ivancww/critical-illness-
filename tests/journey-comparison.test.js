import test from 'node:test';
import assert from 'node:assert/strict';
import { journeyComparison } from '../src/domain/journey-comparison.js';
test('custom months compare savings and conditional cover against an income proxy', () => {
 const r=journeyComparison({income:10000,savings:60000,protection:120000,months:18});
 assert.deepEqual(r,{required:180000,conditionalTotal:180000,gap:0,savingsMonths:6,conditionalMonths:18});
});
test('zero income never implies an infinite duration', () => {
 const r=journeyComparison({income:0,savings:0,protection:100,months:6}); assert.equal(r.savingsMonths,null); assert.equal(r.conditionalMonths,null); assert.equal(r.required,0);
});
test('reject missing, unsafe and invalid inputs while accepting large amounts', () => {
 for (const input of [{income:undefined,savings:0,protection:0,months:6},{income:1,savings:0,protection:0,months:0},{income:1,savings:0,protection:0,months:1.5},{income:1e13,savings:0,protection:0,months:6}]) assert.throws(()=>journeyComparison(input));
 assert.equal(journeyComparison({income:1e12,savings:0,protection:0,months:1200}).required,1.2e15);
});
