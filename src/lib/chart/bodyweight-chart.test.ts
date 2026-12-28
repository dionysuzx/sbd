import { describe, expect, it } from 'vitest';
import type { CalendarDate } from '#lib/calendar-date.js';
import type { BodyweightGoal } from '#lib/bodyweight/glide-path.js';
import { WeighIns } from '#lib/data-files/weigh-ins.js';
import { bodyweightChartConfiguration } from './bodyweight-chart.js';
import { glideColor } from './palette.js';
import type { StrokeScale } from './stroke-scale.js';
import type { ChartRange } from '#lib/bodyweight/weigh-in.js';

const scale: StrokeScale = {
	line: 2,
	point: 1,
	tickFont: 12,
	labelFont: 10,
	markerLine: 1.5,
	starOuter: 8,
	starInner: 3.6
};

const goal: BodyweightGoal = {
	meet: { name: 'Summer Slamdown', date: '2027-08-14' as CalendarDate },
	glideStart: { date: '2026-12-28' as CalendarDate, pounds: 207 },
	targetPounds: 223,
	bufferPounds: 2
};

const weighIns = WeighIns.parse([
	{ date: '2026-11-11', pounds: 199.1 },
	{ date: '2026-12-07', pounds: 207 },
	{ date: '2026-12-28', pounds: 207.8 }
]);

const chartOf = (range: ChartRange, chartWidth: number) =>
	bodyweightChartConfiguration({
		weighIns,
		goal,
		range,
		color: '#0072B2',
		averageColor: '#D55E00',
		scale,
		chartWidth
	});

const tickLabels = (range: ChartRange, chartWidth: number) => {
	const axis = chartOf(range, chartWidth).options?.scales?.x;
	const labels = new Map<number, string>();
	const ticks = axis && 'afterBuildTicks' in axis ? axis : undefined;
	if (!ticks) throw new Error('missing x axis');
	const built = { ticks: [] as { value: number }[] };
	(ticks.afterBuildTicks as (axis: typeof built) => void)(built);
	const callback = ticks.ticks?.callback as (value: number) => string;
	for (const tick of built.ticks) labels.set(tick.value, callback(tick.value));
	return [...labels.values()];
};

describe('bodyweight chart configuration', () => {
	it('draws the bodyweight, 7-day average, and dashed glide path, with no old meet line or target band', () => {
		const chart = chartOf('full', 800);
		expect(chart.data.datasets.map((dataset) => dataset.label)).toEqual([
			'Bodyweight',
			'7-day average',
			'Glide path'
		]);
		const glide = chart.data.datasets[2];
		expect(glide.borderColor).toBe(glideColor);
		expect(glide.borderDash).toEqual([6, 4]);
		expect(glide.data).toEqual([
			{ x: expect.any(Number), y: 207 },
			{ x: expect.any(Number), y: 223 }
		]);
		expect(chart.plugins?.map((plugin) => plugin.id)).toEqual(['glideCorridor', 'goalMarker']);
		expect(chart.options?.plugins).not.toHaveProperty('milestoneMarker');
		expect(chart.options?.plugins).not.toHaveProperty('targetBand');
	});

	it('marks the 223 lb goal at Summer Slamdown', () => {
		const marker = chartOf('full', 800).options?.plugins?.goalMarker;
		expect(marker).toMatchObject({ pounds: 223, label: '223 lb · Summer Slamdown' });
	});

	it('shades a ±2 lb corridor around the glide path', () => {
		expect(chartOf('recent', 343).options?.plugins?.glideCorridor).toMatchObject({
			bufferPounds: 2,
			from: { pounds: 207 }
		});
	});

	it('uses weekly day labels on a wide recent view and never rotates them', () => {
		const labels = tickLabels('recent', 860);
		expect(labels[0]).toMatch(/^[A-Z][a-z]{2} \d+$/);
		const ticks = chartOf('recent', 860).options?.scales?.x?.ticks;
		expect(ticks).toMatchObject({ maxRotation: 0, autoSkip: false });
	});

	it('switches a narrow phone view to month labels so dates do not overlap', () => {
		expect(tickLabels('recent', 343)).toEqual(['Dec', 'Jan', 'Feb']);
		const full = tickLabels('full', 343);
		expect(full.length).toBeGreaterThanOrEqual(4);
		for (const label of full) expect(label).toMatch(/^[A-Z][a-z]{2}$/);
		const wide = tickLabels('full', 860);
		for (const label of wide) expect(label).toMatch(/^[A-Z][a-z]{2}$/);
		expect(wide.length).toBeGreaterThan(full.length);
	});
});
