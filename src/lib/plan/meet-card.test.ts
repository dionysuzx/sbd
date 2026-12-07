import { describe, expect, it } from 'vitest';
import program from '../../../data/program.json';
import committedWeeks from '../../../data/program-weeks.json';
import committedLog from '../../../data/training-log.json';
import { ProgramFile } from '#lib/data-files/program.js';
import { ProgramWeeks } from '#lib/data-files/program-weeks.js';
import { TrainingLog } from '#lib/data-files/training-log.js';
import { kilogramsToPounds } from '#lib/mass.js';
import { loadPounds } from '#lib/training/set-group.js';
import { describeRpe, type OfMax, type PriorLift, type TrainingWeek } from './training-week.js';
import {
	barLabels,
	COLLAR_NOTE,
	describePlates,
	EMPTY_BAR_LABEL,
	platesPerSide
} from './plates.js';
import {
	displayedBarLoads,
	meetCard,
	meetCardHtml,
	meetDayOf,
	meetWeekOf,
	rowAddsUp
} from './meet-card.js';

const weeks = ProgramWeeks.parse(committedWeeks);
const meetWeek = meetWeekOf(weeks);
const programData = ProgramFile.parse(program);
const log = TrainingLog.parse(committedLog);
const card = meetCard(meetWeek, programData.meet.name, programData.meet.date);
const loads = displayedBarLoads(meetWeek);

describe('displayed bar loads', () => {
	it('makes plates times two plus the bar (and collars, on meet day) equal the listed kg, for every displayed row', () => {
		expect(loads.length).toBeGreaterThan(0);
		for (const row of loads) {
			expect(rowAddsUp(row), `${row.date} ${row.exerciseId} ${row.kg} kg on ${row.setup}`).toBe(
				true
			);
			expect(describePlates(row.plates)).toBe(
				describePlates(platesPerSide(row.kg, row.setup) ?? [])
			);
		}
	});

	it('meet-bar plates must never render on a gym-bar day', () => {
		const sessionRows = loads.filter((row) => row.surface === 'session');
		expect(sessionRows.length).toBeGreaterThan(0);
		for (const row of sessionRows) {
			expect(row.setup).toBe('gym');
			expect(row.barLabel).toBe(barLabels.gym);
			expect(describePlates(row.plates)).toBe(describePlates(platesPerSide(row.kg, 'gym') ?? []));
			expect(describePlates(row.plates)).not.toBe(
				describePlates(platesPerSide(row.kg, 'meet') ?? [])
			);
		}
		const gymTopSingles = sessionRows.filter((row) => row.kg === 137.5);
		expect(gymTopSingles.length).toBeGreaterThan(0);
		for (const row of gymTopSingles) {
			expect(describePlates(row.plates)).toBe('red, red, white, black, chrome');
			expect(describePlates(row.plates)).not.toBe('red, red, white, chrome');
		}
	});

	it('renders 137.5 kg as red, red, white, chrome only on the meet bar', () => {
		const meetLast = loads.filter((row) => row.surface === 'meet-day' && row.kg === 137.5);
		expect(meetLast.length).toBeGreaterThan(0);
		for (const row of meetLast) {
			expect(row.setup).toBe('meet');
			expect(row.barLabel).toBe(barLabels.meet);
			expect(describePlates(row.plates)).toBe('red, red, white, chrome');
		}
	});
});

describe('one-pager data', () => {
	it('equals the site meet-day plan: same loads, times, gear, and plate math', () => {
		const { meet } = meetDayOf(meetWeek);
		expect(card.barLabel).toBe(barLabels.meet);
		expect(card.collarNote).toBe(COLLAR_NOTE);
		expect(card.lifts.map((lift) => lift.name)).toEqual(['SQUAT', 'BENCH', 'DEADLIFT']);
		card.lifts.forEach((lift, index) => {
			const planned = meet.lifts[index]!;
			const barRows = lift.rows.filter((row) => row.kind === 'bar' || row.kind === 'attempt');
			const plannedLoads = [
				...planned.warmUps.filter((set) => 'kg' in set).map((set) => set.kg),
				...planned.attempts.map((attempt) => attempt.kg)
			];
			expect(barRows.map((row) => row.kg)).toEqual(plannedLoads);
			const timed = lift.rows.filter((row) => row.kind === 'bar' || row.kind === 'movement');
			expect(timed.map((row) => row.minutesOut)).toEqual(
				planned.warmUps.map((set) => `${set.minutesBeforeOpener} min`)
			);
			const loaded = lift.rows.filter((row) => row.setup === 'meet' && row.kg !== undefined);
			for (const row of loaded) {
				expect(row.barLabel).toBe(barLabels.meet);
				expect(describePlates(row.plates)).toBe(
					describePlates(platesPerSide(row.kg!, 'meet') ?? [])
				);
			}
		});
	});

	it('puts the meet-bar label once in the title block, not on each lift header', () => {
		const html = meetCardHtml(card);
		expect(COLLAR_NOTE).toBe('Meet bar + collars 25 kg: drop one black per side vs the gym.');
		expect(html).toContain(`<p class="banner">${COLLAR_NOTE}</p>`);
		expect(html).not.toContain('Meet bar has 2.5 kg collars');
		expect(html).toContain('empty bar, no collars');
		expect(html).toContain('Fly = 2nd at RPE');
		expect((html.match(/Meet bar \+ collars 25 kg/g) ?? []).length).toBe(1);
		expect(html).not.toMatch(/<h2>[^<]*Meet bar/);
		expect(html).not.toContain('class="collar"');
		expect(html).not.toContain(barLabels.gym);
	});

	it('shows shared gear and the deadlift grip note, not socks or hook in the gear column', () => {
		const [squat, bench, deadlift] = card.lifts;
		const gearAt = (lift: (typeof card.lifts)[number], kg: number) =>
			lift.rows.filter((row) => row.kg === kg).map((row) => row.gear);
		expect(gearAt(squat, 60)).toEqual(['sleeves']);
		expect(gearAt(squat, 110)).toEqual(['sleeves, belt']);
		expect(gearAt(squat, 125)).toEqual(['sleeves, belt, wraps']);
		expect(gearAt(squat, 150)).toEqual(['sleeves, belt, wraps']);
		expect(gearAt(bench, 85)).toEqual(['']);
		expect(gearAt(bench, 100)).toEqual(['wraps']);
		expect(gearAt(bench, 120)).toEqual(['wraps']);
		expect(gearAt(deadlift, 70)).toEqual(['']);
		expect(gearAt(deadlift, 100)).toEqual(['']);
		expect(gearAt(deadlift, 120)).toEqual(['belt']);
		expect(gearAt(deadlift, 137.5)).toEqual(['belt']);
		expect(gearAt(deadlift, 150)).toEqual(['belt']);
		expect(deadlift.gripNote).toBe(
			'Grip: double overhand through 100, hook grip from 120 on (all attempts). No straps.'
		);
		expect(squat.gripNote).toBeUndefined();
		expect(bench.gripNote).toBeUndefined();
		const html = meetCardHtml(card);
		expect(html).toContain(deadlift.gripNote!);
		expect(html).not.toContain('socks');
		expect(html).not.toMatch(/class="gear">[^<]*hook/);
	});
});

describe('structured meet-week numbers', () => {
	it('keeps of-max percentages true to the planned load', () => {
		for (const { kg, ofMax, label } of ofMaxClaims(meetWeek)) {
			expect(ofMax.maxKg, label).toBeGreaterThan(kg);
			if (ofMax.percent !== undefined) {
				expect(Math.round((kg / ofMax.maxKg) * 100), label).toBe(ofMax.percent);
			}
		}
	});

	it('matches last-lift claims to the training log, and quoted pounds to quoted kilos', () => {
		for (const { exerciseId, prior, label } of priorClaims(meetWeek)) {
			if (prior.lb !== undefined) {
				expect(Math.abs(kilogramsToPounds(prior.kg) - prior.lb), label).toBeLessThan(0.6);
			}
			const groups = log
				.filter((session) => session.date === prior.date && session.exercise.id === exerciseId)
				.flatMap((session) => session.setGroups);
			const match = groups.find((group) => {
				if (prior.lb !== undefined && loadPounds(group.load) !== prior.lb) return false;
				if (prior.reps !== undefined && group.effort.count !== prior.reps) return false;
				if (prior.rpe !== undefined && prior.rpe.kind === 'exact') {
					return group.rpe === prior.rpe.rpe;
				}
				if (prior.rpe !== undefined && prior.rpe.kind === 'range' && group.rpe !== undefined) {
					return group.rpe >= prior.rpe.from && group.rpe <= prior.rpe.to;
				}
				return prior.lb !== undefined || prior.kg !== undefined;
			});
			expect(match, label).toBeTruthy();
		}
	});

	it('uses only half-step RPEs in structured claims', () => {
		for (const claim of [...priorClaims(meetWeek), ...ofMaxAsClaims(meetWeek)]) {
			const targets = [claim.prior?.rpe, claim.ofMax?.rpe];
			const label = claim.label;
			for (const target of targets) {
				if (target === undefined) continue;
				const value =
					target.kind === 'exact' || target.kind === 'at-most'
						? target.rpe
						: target.kind === 'range'
							? target.from
							: undefined;
				if (value !== undefined) {
					expect(value * 2, `${label} ${describeRpe(target)}`).toBe(Math.round(value * 2));
				}
			}
		}
	});
});

function ofMaxClaims(week: TrainingWeek): readonly {
	readonly kg: number;
	readonly ofMax: OfMax;
	readonly label: string;
}[] {
	const claims: { kg: number; ofMax: OfMax; label: string }[] = [];
	for (const day of week.days) {
		for (const item of day.work) {
			if (item.ofMax !== undefined && item.kg !== undefined) {
				claims.push({
					kg: item.kg,
					ofMax: item.ofMax,
					label: `${day.date} ${item.exercise.id} ${item.kg}`
				});
			}
		}
		for (const lift of day.meet?.lifts ?? []) {
			for (const [index, attempt] of lift.attempts.entries()) {
				if (attempt.ofMax !== undefined) {
					claims.push({
						kg: attempt.kg,
						ofMax: attempt.ofMax,
						label: `${lift.exercise.id} attempt ${index + 1}`
					});
				}
			}
		}
	}
	return claims;
}

function priorClaims(week: TrainingWeek): readonly {
	readonly exerciseId: string;
	readonly prior: PriorLift;
	readonly ofMax?: OfMax;
	readonly label: string;
}[] {
	const claims: { exerciseId: string; prior: PriorLift; ofMax?: OfMax; label: string }[] = [];
	for (const day of week.days) {
		for (const item of day.work) {
			for (const prior of item.last ?? []) {
				claims.push({
					exerciseId: item.exercise.id,
					prior,
					label: `${day.date} ${item.exercise.id} last ${prior.date} ${prior.kg} kg`
				});
			}
		}
		for (const lift of day.meet?.lifts ?? []) {
			for (const attempt of lift.attempts) {
				for (const prior of attempt.last ?? []) {
					claims.push({
						exerciseId: lift.exercise.id,
						prior,
						label: `${lift.exercise.id} ${attempt.kg} last ${prior.date} ${prior.kg} kg`
					});
				}
			}
		}
	}
	return claims;
}

function ofMaxAsClaims(
	week: TrainingWeek
): readonly { ofMax?: OfMax; prior?: PriorLift; label: string }[] {
	return ofMaxClaims(week).map((claim) => ({ ofMax: claim.ofMax, label: claim.label }));
}
