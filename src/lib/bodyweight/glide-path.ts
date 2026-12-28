import { dayNumber, daysBetween, type CalendarDate } from '#lib/calendar-date.js';
import type { Meet } from '#lib/competition/meet.js';

/** A straight target line from a starting weight on one date to the goal weight on meet day. */
export type BodyweightGoal = {
	readonly meet: Meet;
	readonly glideStart: { readonly date: CalendarDate; readonly pounds: number };
	readonly targetPounds: number;
	/** Half-height of the shaded corridor around the glide line, for normal daily swings. */
	readonly bufferPounds: number;
};

export type GlidePoint = { readonly date: CalendarDate; readonly pounds: number };

const DAYS_PER_WEEK = 7;

export function glidePoundsOn(goal: BodyweightGoal, date: CalendarDate): number {
	const { glideStart, targetPounds, meet } = goal;
	const progress = daysBetween(glideStart.date, date) / daysBetween(glideStart.date, meet.date);
	return glideStart.pounds + progress * (targetPounds - glideStart.pounds);
}

export function glidePoundsPerWeek(goal: BodyweightGoal): number {
	const weeks = daysBetween(goal.glideStart.date, goal.meet.date) / DAYS_PER_WEEK;
	return (goal.targetPounds - goal.glideStart.pounds) / weeks;
}

/** The glide line clipped to a day range, so it never draws outside the visible window. */
export function glideSegment(
	goal: BodyweightGoal,
	fromDay: number,
	toDay: number
): readonly GlidePoint[] {
	const start = Math.max(fromDay, dayNumber(goal.glideStart.date));
	const end = Math.min(toDay, dayNumber(goal.meet.date));
	if (end <= start) return [];
	return [start, end].map((day) => {
		const date = dateOfDay(day);
		return { date, pounds: glidePoundsOn(goal, date) };
	});
}

export function dateOfDay(day: number): CalendarDate {
	return new Date(day * 86_400_000).toISOString().slice(0, 10) as CalendarDate;
}

export type PaceStatus = {
	readonly kind: 'on-pace' | 'above' | 'below';
	readonly glidePounds: number;
	readonly deltaPounds: number;
};

export function paceStatus(
	goal: BodyweightGoal,
	averagePounds: number,
	date: CalendarDate
): PaceStatus {
	const glidePounds = glidePoundsOn(goal, date);
	const deltaPounds = averagePounds - glidePounds;
	const kind =
		Math.abs(deltaPounds) <= goal.bufferPounds ? 'on-pace' : deltaPounds > 0 ? 'above' : 'below';
	return { kind, glidePounds, deltaPounds };
}
