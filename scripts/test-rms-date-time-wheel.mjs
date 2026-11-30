import assert from 'node:assert/strict';
import {currentWheelValues,dateWithWheelParts,daysInWheelMonth,isWheelDate,isWheelTime} from '../src/rmsDateTimeWheel.mjs';

assert.equal(daysInWheelMonth(2024,2),29);
assert.equal(daysInWheelMonth(2026,2),28);
assert.equal(daysInWheelMonth(1900,2),28);
assert.equal(daysInWheelMonth(2000,2),29);
assert.equal(dateWithWheelParts(2026,4,31),'2026-04-30');
assert.equal(dateWithWheelParts(2024,2,31),'2024-02-29');
assert.equal(dateWithWheelParts(2025,2,29),'2025-02-28');
assert.equal(isWheelDate('2026-11-31'),false);
assert.equal(isWheelDate('2024-02-29'),true);
assert.equal(isWheelDate(''),false);
assert.equal(isWheelTime('00:00'),true);
assert.equal(isWheelTime('23:59'),true);
assert.equal(isWheelTime('24:00'),false);
assert.equal(isWheelTime('08:60'),false);
assert.deepEqual(currentWheelValues(new Date('2026-11-30T20:00:00Z')),{date:'2026-12-01',time:'00:00'});
console.log('RMS date/time: valid leap days, month/year clamping, 24h display and Baku date rollover passed.');
