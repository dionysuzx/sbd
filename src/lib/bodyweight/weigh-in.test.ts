import { describe, expect, it } from 'vitest';
import { dayNumber, type CalendarDate } from '#lib/calendar-date.js';
import { WeighIns } from '#lib/data-files/weigh-ins.js';
import type { BodyweightGoal } from './glide-path.js';
import { averageInTrailingWeek, bodyweightChartDomain, summarizeBodyweight } from './weigh-in.js';

const goal: BodyweightGoal = {
	meet: { name: 'Summer Slamdown', date: '2027-08-14' as CalendarDate },
	glideStart: { date: '2026-12-28' as CalendarDate, pounds: 207 },
	targetPounds: 223,
	bufferPounds: 2
};

const day = (date: string) => dayNumber(date as CalendarDate);

const history = WeighIns.parse([
	{ date: '2026-11-11', pounds: 199.1 },
	{ date: '2026-11-28', pounds: 202.2 },
	{ date: '2026-12-28', pounds: 207.8 }
]);

describe('averageInTrailingWeek', () => {
	it('averages weigh-ins in the seven calendar days ending on the given date', () => {
		const weighIns = WeighIns.parse([
			{ date: '2026-11-01', pounds: 200 },
			{ date: '2026-11-05', pounds: 202 },
			{ date: '2026-11-08', pounds: 204 }
		]);
		expect(averageInTrailingWeek(weighIns, '2026-11-08' as CalendarDate)).toBe(203);
		expect(averageInTrailingWeek(weighIns, '2026-11-05' as CalendarDate)).toBe(201);
	});
});

describe('summarizeBodyweight', () => {
	it('reports the latest weigh-in and trailing seven-day average', () => {
		const weighIns = WeighIns.parse([
			{ date: '2026-11-20', pounds: 203.5 },
			{ date: '2026-11-23', pounds: 201.9 },
			{ date: '2026-11-28', pounds: 202.2 }
		]);
		const summary = summarizeBodyweight(weighIns);
		expect(summary?.latest.pounds).toBe(202.2);
		expect(summary?.sevenDayAverage).toBeCloseTo(202.05);
	});

	it('has nothing to summarize without weigh-ins', () => {
		expect(summarizeBodyweight([])).toBeUndefined();
	});
});

describe('bodyweightChartDomain', () => {
	it('runs the full range from the first weigh-in through the goal meet', () => {
		const domain = bodyweightChartDomain({ weighIns: history, goal, range: 'full' });
		expect(domain).toMatchObject({ xMin: day('2026-11-11') - 1, xMax: day('2027-08-14') + 2 });
	});

	it('keeps the 223 lb goal and its buffer in view on the full range', () => {
		const domain = bodyweightChartDomain({ weighIns: history, goal, range: 'full' });
		expect(domain?.yMax).toBeGreaterThanOrEqual(225);
		expect(domain?.yMin).toBeLessThanOrEqual(197);
	});

	it('zooms the recent range onto the latest weigh-ins and the next stretch of the glide', () => {
		const domain = bodyweightChartDomain({ weighIns: history, goal, range: 'recent' });
		expect(domain).toMatchObject({ xMin: day('2026-11-11') - 1, xMax: day('2027-02-08') + 2 });
	});

	it('slides the recent window forward as newer weigh-ins arrive', () => {
		const later = WeighIns.parse([...history, { date: '2027-04-01', pounds: 214 }]);
		const domain = bodyweightChartDomain({ weighIns: later, goal, range: 'recent' });
		expect(domain).toMatchObject({ xMin: day('2027-02-04') - 1, xMax: day('2027-05-13') + 2 });
	});

	it('keeps the recent range zoomed in vertically instead of stretching to 223 lb', () => {
		const domain = bodyweightChartDomain({ weighIns: history, goal, range: 'recent' });
		expect(domain?.yMax).toBeLessThan(220);
	});

	it('stops the recent range at the goal meet', () => {
		const near = WeighIns.parse([...history, { date: '2027-08-01', pounds: 222 }]);
		const domain = bodyweightChartDomain({ weighIns: near, goal, range: 'recent' });
		expect(domain?.xMax).toBe(day('2027-08-14') + 2);
	});

	it('has no domain without weigh-ins', () => {
		expect(bodyweightChartDomain({ weighIns: [], goal, range: 'full' })).toBeUndefined();
	});
});
