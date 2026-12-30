import { describe, expect, it } from 'vitest';
import { TrainingLog } from './data-files/training-log.js';
import { formatBarbellLoad, formatKilogramLoad, kilogramsOf, poundsOf } from './mass.js';
import { isBarbellLift } from './training/exercise.js';
import committedLog from '../../data/training-log.json';

describe('kilogramsOf', () => {
	it('recovers the original kg of loads logged in kg', () => {
		expect(kilogramsOf(308.5)).toBe(140);
		expect(kilogramsOf(286.5)).toBe(130);
		expect(kilogramsOf(319.5)).toBe(145);
		expect(kilogramsOf(292)).toBe(132.5);
		expect(kilogramsOf(303)).toBe(137.5);
		expect(kilogramsOf(380.5)).toBe(172.5);
	});

	it('converts pound-plate loads to the nearest half kilogram', () => {
		expect(kilogramsOf(225)).toBe(102);
		expect(kilogramsOf(295)).toBe(134);
		expect(kilogramsOf(315)).toBe(143);
	});
});

describe('barbell load formatting', () => {
	it('shows a logged pound load kg first, keeping the logged pounds', () => {
		expect(formatBarbellLoad(308.5)).toBe('140 kg (308.5 lb)');
		expect(formatBarbellLoad(225)).toBe('102 kg (225 lb)');
	});

	it('shows a planned kg load kg first with pounds to the nearest half pound', () => {
		expect(formatKilogramLoad(140)).toBe('140 kg (308.5 lb)');
		expect(formatKilogramLoad(137.5)).toBe('137.5 kg (303 lb)');
		expect(poundsOf(150)).toBe(330.5);
	});
});

describe('committed barbell loads', () => {
	const sessions = TrainingLog.parse(committedLog);
	const loads = sessions
		.filter((session) => isBarbellLift(session.exercise))
		.flatMap((session) =>
			session.setGroups.flatMap((group) =>
				group.load.kind === 'weight' ? [{ session, pounds: group.load.pounds as number }] : []
			)
		);

	it('reads every kg load named in its note back as that kg', () => {
		const checked = loads.flatMap(({ session, pounds }) => {
			const named = session.setGroups
				.find((group) => group.load.kind === 'weight' && group.load.pounds === pounds)
				?.note?.match(/^(\d+(?:\.\d+)?) kg\b/);
			return named ? [[pounds, Number(named[1])] as const] : [];
		});
		expect(checked.length).toBeGreaterThan(20);
		for (const [pounds, kg] of checked) expect(kilogramsOf(pounds), `${pounds} lb`).toBe(kg);
	});

	it('never maps two different logged loads of one lift onto the same kg', () => {
		const byExercise = Map.groupBy(loads, ({ session }) => session.exercise.id);
		for (const [exercise, entries] of byExercise) {
			const poundsByKg = new Map<number, Set<number>>();
			for (const { pounds } of entries) {
				const kg = kilogramsOf(pounds);
				poundsByKg.set(kg, (poundsByKg.get(kg) ?? new Set()).add(pounds));
			}
			for (const [kg, pounds] of poundsByKg) {
				expect(pounds.size, `${exercise} ${kg} kg`).toBe(1);
			}
		}
	});
});
