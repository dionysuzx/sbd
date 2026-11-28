import { describe, expect, it } from 'vitest';
import { dayNumber, type CalendarDate } from '#lib/calendar-date.js';
import { WeighIns } from '#lib/data-files/weigh-ins.js';
import {
	averageInTrailingWeek,
	bodyweightChartDomain,
	describeTargetStatus,
	summarizeBodyweight
} from './weigh-in.js';

const meetDate = '2026-12-12' as CalendarDate;
const floorPounds = 205;
const bandCeilingPounds = 207;

describe('describeTargetStatus', () => {
	it('says how far the latest weigh-in is below the floor', () => {
		expect(describeTargetStatus(202.2, floorPounds)).toBe(
			'2.8 lb below the 205.0 lb weigh-in target'
		);
	});

	it('says how far the latest weigh-in is above the floor', () => {
		expect(describeTargetStatus(205.6, floorPounds)).toBe(
			'0.6 lb above the 205.0 lb weigh-in target'
		);
	});

	it('notes when the latest weigh-in is exactly at the floor', () => {
		expect(describeTargetStatus(205, floorPounds)).toBe('at the 205.0 lb weigh-in target');
	});
});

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
	it('reports the latest weigh-in, trailing seven-day average, and target status', () => {
		const weighIns = WeighIns.parse([
			{ date: '2026-11-20', pounds: 203.5 },
			{ date: '2026-11-23', pounds: 201.9 },
			{ date: '2026-11-28', pounds: 202.2 }
		]);
		const summary = summarizeBodyweight(weighIns, floorPounds);
		expect(summary?.latest.pounds).toBe(202.2);
		expect(summary?.sevenDayAverage).toBeCloseTo(202.05);
		expect(summary?.targetStatus).toBe('2.8 lb below the 205.0 lb weigh-in target');
	});

	it('has nothing to summarize without weigh-ins', () => {
		expect(summarizeBodyweight([], floorPounds)).toBeUndefined();
	});
});

describe('bodyweightChartDomain', () => {
	it('spans the x axis from the first weigh-in to meet day, with a short pad', () => {
		const domain = bodyweightChartDomain({
			weighIns: WeighIns.parse([
				{ date: '2026-11-11', pounds: 199.1 },
				{ date: '2026-11-28', pounds: 202.2 }
			]),
			meetDate,
			floorPounds,
			bandCeilingPounds
		});
		expect(domain).toMatchObject({
			xMin: dayNumber('2026-11-11' as CalendarDate) - 1,
			xMax: dayNumber(meetDate) + 2
		});
	});

	it('fits the y axis around the weigh-ins and the 205–207 lb target band', () => {
		const domain = bodyweightChartDomain({
			weighIns: WeighIns.parse([
				{ date: '2026-11-15', pounds: 198.2 },
				{ date: '2026-11-26', pounds: 205.6 }
			]),
			meetDate,
			floorPounds,
			bandCeilingPounds
		});
		expect(domain).toMatchObject({ yMin: 196, yMax: 210 });
	});

	it('keeps the 205 lb floor in view when every weigh-in is heavier than the band', () => {
		const domain = bodyweightChartDomain({
			weighIns: WeighIns.parse([
				{ date: '2026-11-11', pounds: 210 },
				{ date: '2026-11-12', pounds: 212 }
			]),
			meetDate,
			floorPounds,
			bandCeilingPounds
		});
		expect(domain).toMatchObject({ yMin: 202, yMax: 214 });
	});

	it('keeps the 207 lb band ceiling in view when every weigh-in is lighter', () => {
		const domain = bodyweightChartDomain({
			weighIns: WeighIns.parse([
				{ date: '2026-11-11', pounds: 190 },
				{ date: '2026-11-12', pounds: 192 }
			]),
			meetDate,
			floorPounds,
			bandCeilingPounds
		});
		expect(domain).toMatchObject({ yMin: 188, yMax: 210 });
	});

	it('extends the x axis to later weigh-ins if they fall after the meet', () => {
		const domain = bodyweightChartDomain({
			weighIns: WeighIns.parse([{ date: '2026-12-14', pounds: 206 }]),
			meetDate,
			floorPounds,
			bandCeilingPounds
		});
		expect(domain?.xMax).toBe(dayNumber('2026-12-14' as CalendarDate) + 2);
	});

	it('has no domain without weigh-ins', () => {
		expect(
			bodyweightChartDomain({ weighIns: [], meetDate, floorPounds, bandCeilingPounds })
		).toBeUndefined();
	});
});
