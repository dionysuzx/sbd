import { dayNumber, type CalendarDate } from '#lib/calendar-date.js';
import type { Pounds } from '#lib/mass.js';
import { glideSegment, type BodyweightGoal } from './glide-path.js';

export type WeighIn = { readonly date: CalendarDate; readonly pounds: Pounds };

const domainYPadPounds = 2;
const domainXPadStartDays = 1;
const domainXPadEndDays = 2;
const trailingWeekDays = 6;

/** Recent shows the latest stretch of weigh-ins plus the next stretch of the glide path. */
export const chartRanges = ['recent', 'full'] as const;
export type ChartRange = (typeof chartRanges)[number];
const recentLookbackDays = 56;
const recentLookaheadDays = 42;

export type BodyweightChartDomain = {
	readonly xMin: number;
	readonly xMax: number;
	readonly yMin: number;
	readonly yMax: number;
};

export type BodyweightSummary = {
	readonly latest: WeighIn;
	readonly sevenDayAverage: number;
};

export function averageInTrailingWeek(
	weighIns: readonly WeighIn[],
	asOf: CalendarDate
): number | undefined {
	const windowed = weighIns.filter((weighIn) => {
		const age = dayNumber(asOf) - dayNumber(weighIn.date);
		return age >= 0 && age <= trailingWeekDays;
	});
	if (windowed.length === 0) return undefined;
	return windowed.reduce((sum, weighIn) => sum + weighIn.pounds, 0) / windowed.length;
}

export function rollingSevenDayAverages(
	weighIns: readonly WeighIn[]
): readonly { readonly date: CalendarDate; readonly pounds: number }[] {
	const chronological = chronologicalWeighIns(weighIns);
	return chronological.flatMap((weighIn) => {
		const pounds = averageInTrailingWeek(chronological, weighIn.date);
		return pounds === undefined ? [] : [{ date: weighIn.date, pounds }];
	});
}

export function summarizeBodyweight(weighIns: readonly WeighIn[]): BodyweightSummary | undefined {
	const latest = chronologicalWeighIns(weighIns).at(-1);
	if (!latest) return undefined;
	const sevenDayAverage = averageInTrailingWeek(weighIns, latest.date);
	if (sevenDayAverage === undefined) return undefined;
	return { latest, sevenDayAverage };
}

export function bodyweightChartDomain(input: {
	readonly weighIns: readonly WeighIn[];
	readonly goal: BodyweightGoal;
	readonly range: ChartRange;
}): BodyweightChartDomain | undefined {
	const chronological = chronologicalWeighIns(input.weighIns);
	const first = chronological[0];
	const last = chronological.at(-1);
	if (!first || !last) return undefined;
	const { goal, range } = input;
	const firstDay = dayNumber(first.date);
	const lastDay = dayNumber(last.date);
	const runwayEnd = Math.max(dayNumber(goal.meet.date), lastDay);

	const windowStart =
		range === 'recent' ? Math.max(firstDay, lastDay - recentLookbackDays) : firstDay;
	const windowEnd =
		range === 'recent' ? Math.min(runwayEnd, lastDay + recentLookaheadDays) : runwayEnd;
	const xMin = windowStart - domainXPadStartDays;
	const xMax = windowEnd + domainXPadEndDays;

	const visible = chronological
		.filter((weighIn) => dayNumber(weighIn.date) >= windowStart)
		.map((weighIn) => weighIn.pounds);
	const glide = glideSegment(goal, xMin, xMax).map((point) => point.pounds);
	const target = range === 'full' ? [goal.targetPounds] : [];
	const lows = [...visible, ...glide.map((pounds) => pounds - goal.bufferPounds), ...target];
	const highs = [...visible, ...glide.map((pounds) => pounds + goal.bufferPounds), ...target];
	return {
		xMin,
		xMax,
		yMin: evenFloor(Math.min(...lows) - domainYPadPounds),
		yMax: evenCeil(Math.max(...highs) + domainYPadPounds)
	};
}

function evenFloor(value: number): number {
	return Math.floor(value / 2) * 2;
}

function evenCeil(value: number): number {
	return Math.ceil(value / 2) * 2;
}

function chronologicalWeighIns(weighIns: readonly WeighIn[]): WeighIn[] {
	return weighIns.toSorted((a, b) => a.date.localeCompare(b.date));
}
