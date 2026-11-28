import {
	bodyweightChartDomain,
	rollingSevenDayAverages,
	type WeighIn
} from '#lib/bodyweight/weigh-in.js';
import { dayNumber, formatLongDate, type CalendarDate } from '#lib/calendar-date.js';
import { formatKilograms, formatPounds } from '#lib/mass.js';
import type { LineChartConfiguration } from './line-chart.svelte.js';
import { targetBandColors } from './palette.js';
import { milestoneMarker, targetBand } from './plugins.js';
import type { StrokeScale } from './stroke-scale.js';
import { timelineAxis, valueAxis, type Timeline } from './timeline.js';
import { fontFamily } from './typography.js';

export type BodyweightChartInput = {
	readonly weighIns: readonly WeighIn[];
	readonly meetDate: CalendarDate;
	readonly floorPounds: number;
	readonly bandCeilingPounds: number;
	readonly color: string;
	readonly averageColor: string;
	readonly scale: StrokeScale;
};

const POINT_RADIUS = 3.5;
const POINT_HOVER_RADIUS = 5;
const LINE_WIDTH = 1.5;
const AVERAGE_LINE_WIDTH = 1.75;

export function bodyweightChartConfiguration(input: BodyweightChartInput): LineChartConfiguration {
	const domain = bodyweightChartDomain(input);
	if (!domain) {
		return emptyConfiguration();
	}

	const { color, averageColor, scale } = input;
	const weighIns = input.weighIns.toSorted((a, b) => a.date.localeCompare(b.date));
	const averages = rollingSevenDayAverages(weighIns);
	const xAxis = bodyweightTimeAxis({ firstDay: domain.xMin, lastDay: domain.xMax }, scale);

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
				}
			]
		},
		plugins: [targetBand, milestoneMarker],
		options: {
			maintainAspectRatio: false,
			animation: false,
			interaction: { mode: 'index', intersect: false },
			plugins: {
				legend: { display: false },
				tooltip: {
					callbacks: {
						title: ([item]) => formatLongDate(weighIns[item.dataIndex].date),
						label: (item) => {
							const pounds = item.parsed.y;
							if (pounds === null) return '';
							if (item.dataset.label === '7-day average') {
								return `7-day average: ${formatPounds(pounds)} lb`;
							}
							return `${formatPounds(pounds)} lb (${formatKilograms(pounds)} kg)`;
						}
					}
				},
				targetBand: {
					yMin: input.floorPounds,
					yMax: input.bandCeilingPounds,
					label: 'Weigh-in target',
					fill: targetBandColors.fill,
					labelColor: targetBandColors.label,
					scale,
					font: fontFamily
				},
				milestoneMarker: {
					x: dayNumber(input.meetDate),
					label: 'Meet',
					scale,
					font: fontFamily,
					labelAlign: 'right'
				}
			},
			scales: {
				x: xAxis,
				y: valueAxis('Weight (lb)', scale, { min: domain.yMin, max: domain.yMax })
			}
		}
	};
}

function bodyweightTimeAxis(timeline: Timeline, scale: StrokeScale) {
	const axis = timelineAxis(timeline, scale);
	return {
		...axis,
		ticks: {
			...axis.ticks,
			maxRotation: 0,
			minRotation: 0,
			autoSkip: false
		}
	};
}

function emptyConfiguration(): LineChartConfiguration {
	return { type: 'line', data: { datasets: [] } };
}
