import { describe, expect, it } from 'vitest';
import { dayNumber, type CalendarDate } from '#lib/calendar-date.js';
import { ProgramFile } from '#lib/data-files/program.js';
import committedProgram from '../../../data/program.json';
import {
	glidePoundsOn,
	glidePoundsPerWeek,
	glideSegment,
	paceStatus,
	type BodyweightGoal
} from './glide-path.js';

const goal: BodyweightGoal = ProgramFile.parse(committedProgram).bodyweightGoal;
const date = (value: string) => value as CalendarDate;

describe('glide path', () => {
	it('starts at 207 lb on Dec 28, 2026 and reaches 223 lb on Aug 14, 2027', () => {
		expect(glidePoundsOn(goal, date('2026-12-28'))).toBe(207);
		expect(glidePoundsOn(goal, date('2027-08-14'))).toBe(223);
	});

	it('climbs at about half a pound per week', () => {
		expect(glidePoundsPerWeek(goal)).toBeCloseTo(0.489, 3);
		expect(glidePoundsOn(goal, date('2027-01-04'))).toBeCloseTo(207.49, 2);
	});

	it('draws only the part of the glide inside the visible window', () => {
		const segment = glideSegment(
			goal,
			dayNumber(date('2027-01-10')),
			dayNumber(date('2027-02-08'))
		);
		expect(segment.map((point) => point.date)).toEqual(['2027-01-10', '2027-02-08']);
		const before = glideSegment(goal, dayNumber(date('2026-11-01')), dayNumber(date('2026-12-20')));
		expect(before).toEqual([]);
	});

	it('starts the segment at the glide start when the window opens earlier', () => {
		const segment = glideSegment(
			goal,
			dayNumber(date('2026-11-10')),
			dayNumber(date('2027-02-08'))
		);
		expect(segment[0]).toEqual({ date: '2026-12-28', pounds: 207 });
	});
});

describe('paceStatus', () => {
	it('calls the average on pace inside the ±2 lb corridor', () => {
		expect(paceStatus(goal, 206.2, date('2026-12-28'))).toMatchObject({ kind: 'on-pace' });
		expect(paceStatus(goal, 209, date('2026-12-28')).kind).toBe('on-pace');
	});

	it('flags averages outside the corridor as above or below pace', () => {
		expect(paceStatus(goal, 209.5, date('2026-12-28')).kind).toBe('above');
		expect(paceStatus(goal, 204.5, date('2026-12-28')).kind).toBe('below');
	});
});
