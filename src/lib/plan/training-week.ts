import { dayNumber, daysBetween, formatShortDay, type CalendarDate } from '#lib/calendar-date.js';
import type { Meet } from '#lib/competition/meet.js';
import type { Exercise, MainLift, Measure } from '#lib/training/exercise.js';
import type { Count, Rpe } from '#lib/training/set-group.js';
import { EMPTY_BAR_KG, type Kilograms } from './plates.js';

export type CountRange = { readonly min: Count; readonly max: Count };

export type RpeTarget =
	| { readonly kind: 'exact'; readonly rpe: Rpe }
	| { readonly kind: 'range'; readonly from: Rpe; readonly to: Rpe }
	| { readonly kind: 'at-most'; readonly rpe: Rpe }
	| { readonly kind: 'cue'; readonly label: string };

export type WeekIntensity = {
	readonly mainLifts?: RpeTarget;
	readonly bench?: RpeTarget;
	/** Overrides the usual ~9 for non-rehab accessories, e.g. a lighter preload week. */
	readonly accessories?: RpeTarget;
};

export type Prescription = {
	readonly exercise: Exercise;
	readonly sets: Count;
	readonly effort: {
		readonly measure: Measure;
		readonly count: CountRange;
		readonly perSide: boolean;
	};
	readonly rpe?: RpeTarget;
	/** Exact bar load on David's collarless gym bar. Meet week only. */
	readonly kg?: Kilograms;
	readonly last?: readonly PriorLift[];
	readonly ofMax?: OfMax;
	readonly note?: string;
};

/** A previous logged lift this prescription or attempt is compared to. */
export type PriorLift = {
	readonly date: CalendarDate;
	readonly kg: Kilograms;
	/** Pound load as logged, when the session was on a pound bar. */
	readonly lb?: number;
	readonly rpe?: RpeTarget;
	readonly sets?: Count;
	readonly reps?: Count;
	readonly variation?: string;
};

/** How this load sits relative to an estimated max. */
export type OfMax = {
	readonly maxKg: Kilograms;
	readonly percent?: number;
	readonly rpe?: RpeTarget;
};

type WarmUpShared = {
	readonly reps: CountRange;
	/** Minutes before the opener. On meet day, count attempts on the scoreboard (~1/min). */
	readonly minutesBeforeOpener: Count;
	readonly note?: string;
};

export type BarWarmUp = WarmUpShared & { readonly kind: 'bar'; readonly kg: Kilograms };

export type MovementWarmUp = WarmUpShared & { readonly kind: 'movement'; readonly name: string };

export type WarmUp = BarWarmUp | MovementWarmUp;

export type AttemptOption = { readonly kg: Kilograms; readonly when: string };

export type Attempt = {
	readonly kg: Kilograms;
	readonly last?: readonly PriorLift[];
	readonly ofMax?: OfMax;
	readonly note?: string;
	readonly options: readonly AttemptOption[];
};

export const gearTags = ['sleeves', 'belt', 'wraps'] as const;
export type GearTag = (typeof gearTags)[number];

/** Load at or above which that piece of gear goes on and stays on. */
export type MeetGear = { readonly [K in GearTag]?: Kilograms };

export type DisplayedGearTag = GearTag | 'hook';

export const gearLabels: { readonly [K in DisplayedGearTag]: string } = {
	sleeves: 'sleeves',
	belt: 'belt',
	wraps: 'wraps',
	hook: 'hook'
};

/** Hook grip starts at this load and stays on through attempts. Shown in the gear column, sourced from hookFrom. */
export type MeetGrip = { readonly hookFrom: Kilograms };

/** One lift on meet day, loaded on a meet bar with collars. */
export type MeetLiftPlan = {
	readonly exercise: MainLift;
	readonly note?: string;
	readonly gear?: MeetGear;
	readonly grip?: MeetGrip;
	readonly warmUps: readonly WarmUp[];
	readonly attempts: readonly [Attempt, Attempt, Attempt];
};

export type MeetDay = {
	readonly timingNote: string;
	readonly lifts: readonly [MeetLiftPlan, MeetLiftPlan, MeetLiftPlan];
};

export type PlannedDay = {
	readonly date: CalendarDate;
	readonly title: string;
	readonly note?: string;
	readonly work: readonly Prescription[];
	readonly meet?: MeetDay;
};

export const phases = ['preload', 'build', 'taper', 'meet-week', 'return'] as const;
export type Phase = (typeof phases)[number];

export type TrainingWeek = {
	readonly start: CalendarDate;
	readonly phase: Phase;
	readonly note?: string;
	readonly intensity?: WeekIntensity;
	readonly days: readonly PlannedDay[];
};

/** A run of consecutive weeks written as one plan, such as one of Sina's programs. */
export type TrainingBlock = {
	readonly name: string;
	/** Trainer's guess at a plan Sina has not written yet. */
	readonly predicted: boolean;
	readonly note?: string;
	readonly weeks: readonly TrainingWeek[];
};

/** The newest block is the one the Workout section shows; older blocks stay as history. */
export function currentBlock(blocks: readonly TrainingBlock[]): TrainingBlock | undefined {
	return blocks.at(-1);
}

export const isBarWarmUp = (set: WarmUp): set is BarWarmUp => set.kind === 'bar';

export function lastBarWarmUp(warmUps: readonly WarmUp[]): BarWarmUp | undefined {
	return warmUps.findLast(isBarWarmUp);
}

export function gearFor(
	kg: number,
	gear: { readonly [K in GearTag]?: number } | undefined
): readonly GearTag[] {
	if (gear === undefined) return [];
	return gearTags.filter((tag) => {
		const from = gear[tag];
		return from !== undefined && kg >= from;
	});
}

export function describeGear(tags: readonly DisplayedGearTag[]): string {
	return tags.map((tag) => gearLabels[tag]).join(', ');
}

/** Gear thresholds plus hook from hookFrom, when that load has been reached. */
export function displayedGear(
	kg: number,
	gear: { readonly [K in GearTag]?: number } | undefined,
	grip?: { readonly hookFrom: number }
): readonly DisplayedGearTag[] {
	const tags: DisplayedGearTag[] = [...gearFor(kg, gear)];
	if (grip !== undefined && kg >= grip.hookFrom) tags.push('hook');
	return tags;
}

/** Heaviest loaded warm-up still below the hook-grip threshold. */
export function lastDoubleOverhandKg(
	warmUps: readonly WarmUp[],
	hookFrom: Kilograms
): Kilograms | undefined {
	return warmUps.findLast(
		(set): set is BarWarmUp => isBarWarmUp(set) && set.kg > EMPTY_BAR_KG && set.kg < hookFrom
	)?.kg;
}

export function describeMinutesOut(minutes: Count): string {
	return `${minutes} min`;
}

const phaseLabels: { readonly [P in Phase]: string } = {
	preload: 'Preload',
	build: 'Build',
	taper: 'Taper',
	'meet-week': 'Meet week',
	return: 'Return'
};

const DAYS_PER_WEEK = 7;

function dayOfWeek(week: TrainingWeek, date: CalendarDate): number {
	return daysBetween(week.start, date);
}

export function containsDate(week: TrainingWeek, date: CalendarDate): boolean {
	const offset = dayOfWeek(week, date);
	return offset >= 0 && offset < DAYS_PER_WEEK;
}

export function weekIndexFor(weeks: readonly TrainingWeek[], today: CalendarDate): number {
	const containing = weeks.findIndex((week) => containsDate(week, today));
	if (containing !== -1) return containing;
	const first = weeks[0];
	return first !== undefined && today < first.start ? 0 : Math.max(0, weeks.length - 1);
}

function describeRange(start: CalendarDate): string {
	const first = dayNumber(start);
	const last = first + DAYS_PER_WEEK - 1;
	const [startMonth] = formatShortDay(first).split(' ');
	const [endMonth, endDay] = formatShortDay(last).split(' ');
	return `${formatShortDay(first)} – ${startMonth === endMonth ? endDay : `${endMonth} ${endDay}`}`;
}

export function describeWeek(block: TrainingBlock, index: number, meet: Meet): string {
	const week = block.weeks[index];
	if (week === undefined) throw new Error(`week ${index} is outside ${block.name}`);
	const parts = [describeRange(week.start)];
	if (block.weeks.length > 1) parts.push(`Week ${index + 1} of ${block.weeks.length}`);
	parts.push(phaseLabels[week.phase]);
	const daysOut = daysBetween(week.start, meet.date);
	if (!containsDate(week, meet.date) && daysOut > 0) {
		const weeksOut = Math.floor(daysOut / DAYS_PER_WEEK);
		parts.push(`${weeksOut} ${weeksOut === 1 ? 'week' : 'weeks'} out`);
	}
	return parts.join(' · ');
}

export const describeCount = ({ min, max }: CountRange) =>
	min === max ? `${min}` : `${min}–${max}`;

export function describeDose({ sets, effort }: Prescription): string {
	const unit = effort.measure === 'seconds' ? 's' : '';
	return `${sets} × ${describeCount(effort.count)}${unit}${effort.perSide ? '/side' : ''}`;
}

export function describeRpe(target: RpeTarget): string {
	switch (target.kind) {
		case 'exact':
			return `@${target.rpe}`;
		case 'range':
			return `@${target.from}–${target.to}`;
		case 'at-most':
			return `@≤${target.rpe}`;
		case 'cue':
			return target.label;
	}
}
