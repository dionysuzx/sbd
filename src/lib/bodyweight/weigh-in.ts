import { dayNumber, type CalendarDate } from '#lib/calendar-date.js';
import { formatPounds, type Pounds } from '#lib/mass.js';

export type WeighIn = { readonly date: CalendarDate; readonly pounds: Pounds };

export const targetBandWidthPounds = 2;
const domainYPadPounds = 2;
const domainXPadStartDays = 1;
const domainXPadEndDays = 2;
const trailingWeekDays = 6;

export type BodyweightChartDomain = {
	readonly xMin: number;
	readonly xMax: number;
	readonly yMin: number;
	readonly yMax: number;
};

export type BodyweightSummary = {
	readonly latest: WeighIn;
	readonly sevenDayAverage: number;
	readonly targetStatus: string;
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

export function describeTargetStatus(latestPounds: number, floorPounds: number): string {
	const delta = Math.round((latestPounds - floorPounds) * 10) / 10;
	const floor = `${floorPounds.toFixed(1)} lb weigh-in target`;
	if (delta === 0) return `at the ${floor}`;
	if (delta < 0) return `${formatPounds(-delta)} lb below the ${floor}`;
	return `${formatPounds(delta)} lb above the ${floor}`;
}

export function summarizeBodyweight(
	weighIns: readonly WeighIn[],
	floorPounds: number
): BodyweightSummary | undefined {
	const latest = chronologicalWeighIns(weighIns).at(-1);
	if (!latest) return undefined;
	const sevenDayAverage = averageInTrailingWeek(weighIns, latest.date);
	if (sevenDayAverage === undefined) return undefined;
	return {
		latest,
		sevenDayAverage,
		targetStatus: describeTargetStatus(latest.pounds, floorPounds)
	};
}

export function bodyweightChartDomain(input: {
	readonly weighIns: readonly WeighIn[];
	readonly meetDate: CalendarDate;
	readonly floorPounds: number;
	readonly bandCeilingPounds: number;
}): BodyweightChartDomain | undefined {
	const chronological = chronologicalWeighIns(input.weighIns);
	const first = chronological[0];
	const last = chronological.at(-1);
	if (!first || !last) return undefined;
	const pounds = chronological.map((weighIn) => weighIn.pounds);
	return {
		xMin: dayNumber(first.date) - domainXPadStartDays,
		xMax: Math.max(dayNumber(input.meetDate), dayNumber(last.date)) + domainXPadEndDays,
		yMin: evenFloor(Math.min(...pounds, input.floorPounds) - domainYPadPounds),
		yMax: evenCeil(Math.max(...pounds, input.bandCeilingPounds) + domainYPadPounds)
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
