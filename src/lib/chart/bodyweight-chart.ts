import {
	rollingSevenDayAverages,
	bodyweightChartDomain,
	type ChartRange,
	type WeighIn
} from '#lib/bodyweight/weigh-in.js';
import {
	dateOfDay,
	glidePoundsOn,
	glideSegment,
	type BodyweightGoal
} from '#lib/bodyweight/glide-path.js';
import { dayNumber } from '#lib/calendar-date.js';
import { formatKilograms, formatPounds } from '#lib/mass.js';
import { dateTicks, measureLabel } from './date-ticks.js';
import type { LineChartConfiguration } from './line-chart.svelte.js';
import { glideColor, glideCorridorFill } from './palette.js';
import { glideCorridor, goalMarker } from './plugins.js';
import type { StrokeScale } from './stroke-scale.js';
import { timelineAxis, valueAxis } from './timeline.js';
import { fontFamily } from './typography.js';

export type BodyweightChartInput = {
	readonly weighIns: readonly WeighIn[];
	readonly goal: BodyweightGoal;
	readonly range: ChartRange;
	readonly color: string;
	readonly averageColor: string;
	readonly scale: StrokeScale;
	readonly chartWidth: number;
};

const POINT_RADIUS = 3.5;
const POINT_HOVER_RADIUS = 5;
const LINE_WIDTH = 1.5;
const AVERAGE_LINE_WIDTH = 1.75;
const GLIDE_LINE_WIDTH = 2;
const GLIDE_DASH = [6, 4];

/** Approximate width taken by the y-axis ticks and title. */
const Y_AXIS_WIDTH = 52;

export const GLIDE_LABEL = 'Glide path';

export function bodyweightChartConfiguration(input: BodyweightChartInput): LineChartConfiguration {
	const domain = bodyweightChartDomain(input);
	if (!domain) {
		return { type: 'line', data: { datasets: [] } };
	}

	const { color, averageColor, scale, goal } = input;
	const weighIns = input.weighIns.toSorted((a, b) => a.date.localeCompare(b.date));
	const averages = rollingSevenDayAverages(weighIns);
	const timeline = { firstDay: domain.xMin, lastDay: domain.xMax };
	const ticks = dateTicks({
		timeline,
		plotWidth: Math.max(0, input.chartWidth - Y_AXIS_WIDTH),
		fontSize: scale.tickFont,
		measure: (label, fontSize) => measureLabel(label, fontSize, fontFamily)
	});
	const tickLabels = new Map(ticks.map((tick) => [tick.value, tick.label]));
	const glide = glideSegment(goal, domain.xMin, domain.xMax);
	const glideData = glide.map((point) => ({ x: dayNumber(point.date), y: point.pounds }));

	const axis = timelineAxis(timeline, scale);

	return {
		type: 'line',
		data: {
			datasets: [
				{
					label: 'Bodyweight',
					data: weighIns.map((weighIn) => ({ x: dayNumber(weighIn.date), y: weighIn.pounds })),
					borderColor: color,
					backgroundColor: color,
					borderWidth: LINE_WIDTH,
					tension: 0,
					showLine: weighIns.length > 1,
					pointBackgroundColor: color,
					pointBorderColor: color,
					pointBorderWidth: 1,
					pointRadius: POINT_RADIUS,
					pointHoverRadius: POINT_HOVER_RADIUS,
					pointHitRadius: 10
				},
				{
					label: '7-day average',
					data: averages.map((point) => ({ x: dayNumber(point.date), y: point.pounds })),
					borderColor: averageColor,
					backgroundColor: averageColor,
					borderWidth: AVERAGE_LINE_WIDTH,
					tension: 0.2,
					showLine: averages.length > 1,
					pointRadius: 0,
					pointHoverRadius: 4,
					pointHitRadius: 8,
					pointBorderWidth: 0
				},
				{
					label: GLIDE_LABEL,
					data: glideData,
					borderColor: glideColor,
					backgroundColor: glideColor,
					borderWidth: GLIDE_LINE_WIDTH,
					borderDash: GLIDE_DASH,
					tension: 0,
					showLine: glideData.length > 1,
					pointRadius: 0,
					pointHoverRadius: 0,
					pointHitRadius: 0
				}
			]
		},
		plugins: [glideCorridor, goalMarker],
		options: {
			maintainAspectRatio: false,
			animation: false,
			interaction: { mode: 'nearest', axis: 'x', intersect: false },
			plugins: {
				legend: { display: false },
				tooltip: {
					filter: (item) => item.dataset.label !== GLIDE_LABEL,
					callbacks: {
						title: ([item]) => (item ? formatDayNumber(item.parsed.x) : ''),
						label: (item) => {
							const pounds = item.parsed.y;
							if (pounds === null) return '';
							if (item.dataset.label === '7-day average') {
								return `7-day average: ${formatPounds(pounds)} lb`;
							}
							return `${formatPounds(pounds)} lb (${formatKilograms(pounds)} kg)`;
						},
						afterBody: ([item]) => {
							if (!item || item.parsed.x === null) return [];
							const day = item.parsed.x;
							if (day < dayNumber(goal.glideStart.date) || day > dayNumber(goal.meet.date)) {
								return [];
							}
							return [`Glide: ${formatPounds(glidePoundsOn(goal, dateOfDay(day)))} lb`];
						}
					}
				},
				glideCorridor:
					glide.length === 2
						? {
								from: { x: glideData[0].x, pounds: glideData[0].y },
								to: { x: glideData[1].x, pounds: glideData[1].y },
								bufferPounds: goal.bufferPounds,
								fill: glideCorridorFill
							}
						: false,
				goalMarker: {
					x: dayNumber(goal.meet.date),
					pounds: goal.targetPounds,
					label: `${formatPounds(goal.targetPounds)} lb · ${goal.meet.name}`,
					scale,
					font: fontFamily
				}
			},
			scales: {
				x: {
					...axis,
					afterBuildTicks: (xAxis) => {
						xAxis.ticks = ticks.map(({ value }) => ({ value }));
					},
					ticks: {
						...axis.ticks,
						maxRotation: 0,
						minRotation: 0,
						autoSkip: false,
						callback: (day) => tickLabels.get(Number(day)) ?? ''
					}
				},
				y: valueAxis('Weight (lb)', scale, { min: domain.yMin, max: domain.yMax })
			}
		}
	};
}

const longDay = new Intl.DateTimeFormat('en-US', {
	weekday: 'short',
	month: 'short',
	day: 'numeric',
	year: 'numeric',
	timeZone: 'UTC'
});

function formatDayNumber(day: number | null): string {
	return day === null ? '' : longDay.format(day * 86_400_000);
}
