import { formatShortDay, isMonday } from '#lib/calendar-date.js';
import type { Timeline } from './timeline.js';

export type DateTick = { readonly value: number; readonly label: string };

const MS_PER_DAY = 86_400_000;
const monthFormatter = new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' });
const monthYearFormatter = new Intl.DateTimeFormat('en-US', {
	month: 'short',
	year: '2-digit',
	timeZone: 'UTC'
});

const formatMonth = (day: number) => monthFormatter.format(day * MS_PER_DAY);
const formatMonthYear = (day: number) =>
	monthYearFormatter.format(day * MS_PER_DAY).replace(' ', " '");

const monthOf = (day: number) => new Date(day * MS_PER_DAY).getUTCMonth();
const isFirstOfMonth = (day: number) => new Date(day * MS_PER_DAY).getUTCDate() === 1;

function daysIn({ firstDay, lastDay }: Timeline): number[] {
	const first = Math.ceil(firstDay);
	return Array.from({ length: Math.floor(lastDay) - first + 1 }, (_, i) => first + i);
}

type TickStyle = {
	readonly days: readonly number[];
	readonly label: (day: number) => string;
};

const everyNth = (values: readonly number[], n: number) =>
	values.filter((_, index) => index % n === 0);

/** Tick styles from densest to sparsest; the first that fits the width wins. */
function tickStyles(timeline: Timeline): TickStyle[] {
	const days = daysIn(timeline);
	const mondays = days.filter(isMonday);
	const monthStarts = days.filter(isFirstOfMonth);
	return [
		{ days: mondays, label: formatShortDay },
		{ days: everyNth(mondays, 2), label: formatShortDay },
		{ days: monthStarts, label: formatMonth },
		{ days: everyNth(monthStarts, 2), label: formatMonth },
		{ days: monthStarts.filter((day) => monthOf(day) % 3 === 0), label: formatMonthYear },
		{ days: monthStarts.filter((day) => monthOf(day) === 0), label: formatMonthYear }
	];
}

export type DateTickInput = {
	readonly timeline: Timeline;
	/** Width of the plot area in CSS pixels. */
	readonly plotWidth: number;
	readonly fontSize: number;
	readonly measure: (label: string, fontSize: number) => number;
};

const MIN_GAP = 10;

export function dateTicks({ timeline, plotWidth, fontSize, measure }: DateTickInput): DateTick[] {
	const span = timeline.lastDay - timeline.firstDay;
	const styles = tickStyles(timeline);
	const fits = (style: TickStyle) => {
		if (style.days.length < 2 || span <= 0 || plotWidth <= 0) return false;
		const pixelsPerDay = plotWidth / span;
		return style.days.every((day, index) => {
			const half = measure(style.label(day), fontSize) / 2;
			const left = (day - timeline.firstDay) * pixelsPerDay;
			if (left < half - 1 || plotWidth - left < half - 1) return false;
			const next = style.days[index + 1];
			if (next === undefined) return true;
			const needed = half + measure(style.label(next), fontSize) / 2 + MIN_GAP;
			return (next - day) * pixelsPerDay >= needed;
		});
	};
	const style = styles.find(fits) ?? styles[styles.length - 1];
	return style.days.map((value) => ({ value, label: style.label(value) }));
}

let measuringContext: CanvasRenderingContext2D | null | undefined;

export function measureLabel(label: string, fontSize: number, fontFamily: string): number {
	const estimate = label.length * fontSize * 0.58;
	if (typeof document === 'undefined') return estimate;
	measuringContext ??= document.createElement('canvas').getContext('2d');
	if (!measuringContext) return estimate;
	measuringContext.font = fontSize + 'px ' + fontFamily;
	return measuringContext.measureText(label).width;
}
