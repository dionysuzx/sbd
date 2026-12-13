import { z } from 'zod';
import { daysBetween, dayNumber, isMonday } from '#lib/calendar-date.js';
import { plannedRpe } from '#lib/plan/intensity.js';
import { isEmptyBar, platesPerSide, type BarSetup, type Kilograms } from '#lib/plan/plates.js';
import {
	containsDate,
	isBarWarmUp,
	lastBarWarmUp,
	lastDoubleOverhandKg,
	phases,
	type Attempt,
	type BarWarmUp,
	type CountRange,
	type MeetDay,
	type MeetGear,
	type MeetGrip,
	type MeetLiftPlan,
	type MovementWarmUp,
	type OfMax,
	type PlannedDay,
	type Prescription,
	type PriorLift,
	type RpeTarget,
	type TrainingBlock,
	type TrainingWeek,
	type WeekIntensity
} from '#lib/plan/training-week.js';
import {
	exerciseIds,
	exercises,
	isUnilateral,
	measureOf,
	type MainLift
} from '#lib/training/exercise.js';
import { CalendarDate, Count, Rpe } from './primitives.js';

const Note = z.string().trim().min(1);

const CountOrRange = z.union([
	Count.transform((count): CountRange => ({ min: count, max: count })),
	z
		.string()
		.regex(/^\d+-\d+$/, 'use a whole number or a range like "8-12"')
		.transform((text) => text.split('-').map(Number))
		.pipe(
			z
				.tuple([Count, Count])
				.refine(([min, max]) => min < max, 'a range must go from low to high')
				.transform(([min, max]): CountRange => ({ min, max }))
		)
]);

const RpeCue = z.literal('close to failure');

const RpeTargetFile = z.union([
	Rpe.transform((rpe): RpeTarget => ({ kind: 'exact', rpe })),
	z
		.string()
		.regex(/^<=\d+(\.5)?$/)
		.transform((text) => Number(text.slice(2)))
		.pipe(Rpe)
		.transform((rpe): RpeTarget => ({ kind: 'at-most', rpe })),
	z
		.string()
		.regex(/^\d+(\.5)?-\d+(\.5)?$/, 'use an RPE like 7, "5-6", "<=8", or "close to failure"')
		.transform((text) => text.split('-').map(Number))
		.pipe(
			z
				.tuple([Rpe, Rpe])
				.refine(([from, to]) => from < to, 'an RPE range must go from low to high')
				.transform(([from, to]): RpeTarget => ({ kind: 'range', from, to }))
		),
	RpeCue.transform((label): RpeTarget => ({ kind: 'cue', label }))
]);

const IntensityFile = z
	.strictObject({
		mainLifts: RpeTargetFile.optional(),
		bench: RpeTargetFile.optional(),
		accessories: RpeTargetFile.optional()
	})
	.refine((intensity) => intensity.mainLifts !== undefined || intensity.bench !== undefined, {
		message: 'intensity needs a main-lift or bench target'
	}) satisfies z.ZodType<WeekIntensity, unknown>;

const barLoad = (setup: BarSetup) =>
	z
		.number()
		.positive()
		.refine(
			(kg) => platesPerSide(kg, setup) !== undefined,
			setup === 'gym'
				? 'load must build from kilo plates on a collarless 20 kg bar'
				: 'load must build from kilo plates on a 20 kg bar with 2.5 kg collars'
		)
		.transform((kg) => kg as Kilograms);

const PriorLiftFile = z.strictObject({
	date: CalendarDate,
	kg: z
		.number()
		.positive()
		.transform((kg) => kg as Kilograms),
	lb: z.number().positive().optional(),
	rpe: RpeTargetFile.optional(),
	sets: Count.optional(),
	reps: Count.optional(),
	variation: Note.optional()
}) satisfies z.ZodType<PriorLift, unknown>;

const OfMaxFile = z.strictObject({
	maxKg: z
		.number()
		.positive()
		.transform((kg) => kg as Kilograms),
	percent: z.int().min(1).max(100).optional(),
	rpe: RpeTargetFile.optional()
}) satisfies z.ZodType<OfMax, unknown>;

const PrescriptionFile = z
	.strictObject({
		exercise: z.enum(exerciseIds),
		sets: Count,
		reps: CountOrRange.optional(),
		seconds: CountOrRange.optional(),
		rpe: RpeTargetFile.optional(),
		kg: barLoad('gym').optional(),
		last: z.array(PriorLiftFile).nonempty().optional(),
		ofMax: OfMaxFile.optional(),
		note: Note.optional()
	})
	.transform((raw, context): Prescription => {
		const exercise = exercises[raw.exercise];
		if (raw.kg !== undefined && exercise.category !== 'main-lift') {
			context.issues.push({
				code: 'custom',
				message: `${exercise.name} is not a barbell lift`,
				input: raw,
				path: ['kg']
			});
			return z.NEVER;
		}
		const measure = measureOf(exercise);
		const [expected, unexpected] =
			measure === 'reps' ? (['reps', 'seconds'] as const) : (['seconds', 'reps'] as const);
		const count = raw[expected];
		if (raw[unexpected] !== undefined || count === undefined) {
			context.issues.push({
				code: 'custom',
				message: `${exercise.name} is prescribed in ${measure}`,
				input: raw,
				path: [raw[unexpected] === undefined ? expected : unexpected]
			});
			return z.NEVER;
		}
		return {
			exercise,
			sets: raw.sets,
			effort: { measure, count, perSide: isUnilateral(exercise) },
			rpe: raw.rpe,
			kg: raw.kg,
			last: raw.last,
			ofMax: raw.ofMax,
			note: raw.note
		};
	});

const MeetLoad = barLoad('meet');

/** Empty bar (20 kg, no collars) or a load that builds on the collared meet bar. */
const WarmUpLoad = z
	.number()
	.positive()
	.refine(
		(kg) => isEmptyBar(kg) || platesPerSide(kg, 'meet') !== undefined,
		'a warm-up is the empty 20 kg bar, or kilo plates on a 20 kg bar with 2.5 kg collars'
	)
	.transform((kg) => kg as Kilograms);

const MinutesOut = Count;

const AttemptFile = z.strictObject({
	kg: MeetLoad,
	last: z.array(PriorLiftFile).nonempty().optional(),
	ofMax: OfMaxFile.optional(),
	note: Note.optional(),
	options: z.array(z.strictObject({ kg: MeetLoad, when: Note })).default([])
}) satisfies z.ZodType<Attempt, unknown>;

const BarWarmUpFile = z
	.strictObject({
		kg: WarmUpLoad,
		reps: CountOrRange,
		minutesBeforeOpener: MinutesOut,
		note: Note.optional()
	})
	.transform((raw): BarWarmUp => ({ kind: 'bar', ...raw }));

const MovementWarmUpFile = z
	.strictObject({
		name: Note,
		reps: CountOrRange,
		minutesBeforeOpener: MinutesOut,
		note: Note.optional()
	})
	.transform((raw): MovementWarmUp => ({ kind: 'movement', ...raw }));

const WarmUpFile = z.union([BarWarmUpFile, MovementWarmUpFile]);

const GearThreshold = z
	.number()
	.positive()
	.transform((kg) => kg as Kilograms);

const MeetGearFile = z
	.strictObject({
		sleeves: GearThreshold.optional(),
		belt: GearThreshold.optional(),
		wraps: GearThreshold.optional()
	})
	.refine((gear) => Object.values(gear).some((kg) => kg !== undefined), {
		message: 'gear needs at least one threshold'
	}) satisfies z.ZodType<MeetGear, unknown>;

const MeetGripFile = z.strictObject({
	hookFrom: GearThreshold
}) satisfies z.ZodType<MeetGrip, unknown>;

const ascending = (loads: readonly number[]) =>
	loads.every((kg, index) => index === 0 || kg > loads[index - 1]!);

const countingDown = (minutes: readonly number[]) =>
	minutes.every((value, index) => index === 0 || value < minutes[index - 1]!);

const loadedWarmUpsFollowMovements = (warmUps: readonly { kind: string }[]) => {
	const firstBar = warmUps.findIndex((set) => set.kind === 'bar');
	return firstBar !== -1 && warmUps.slice(firstBar).every((set) => set.kind === 'bar');
};

const meetLift = (id: 'squat' | 'bench' | 'deadlift') =>
	z
		.strictObject({
			exercise: z.literal(id),
			note: Note.optional(),
			gear: MeetGearFile.optional(),
			grip: MeetGripFile.optional(),
			warmUps: z.array(WarmUpFile).nonempty(),
			attempts: z.tuple([AttemptFile, AttemptFile, AttemptFile])
		})
		.refine(({ warmUps }) => loadedWarmUpsFollowMovements(warmUps), {
			message: 'loaded warm-ups must follow any movement warm-ups',
			path: ['warmUps']
		})
		.refine(({ warmUps }) => ascending(warmUps.filter(isBarWarmUp).map((set) => set.kg)), {
			message: 'warm-ups must climb',
			path: ['warmUps']
		})
		.refine(({ attempts }) => ascending(attempts.map((attempt) => attempt.kg)), {
			message: 'attempts must climb',
			path: ['attempts']
		})
		.refine(
			({ warmUps, attempts }) => {
				const last = lastBarWarmUp(warmUps);
				return last !== undefined && last.kg < attempts[0].kg;
			},
			{
				message: 'the last warm-up must be lighter than the opener',
				path: ['warmUps']
			}
		)
		.refine(({ warmUps }) => countingDown(warmUps.map((set) => set.minutesBeforeOpener)), {
			message: 'warm-up times must count down toward the opener',
			path: ['warmUps']
		})
		.refine(
			({ grip, warmUps }) =>
				grip === undefined ||
				(warmUps.some((set) => isBarWarmUp(set) && set.kg === grip.hookFrom) &&
					lastDoubleOverhandKg(warmUps, grip.hookFrom) !== undefined),
			{
				message: 'hookFrom must be a warm-up load with a lighter loaded warm-up before it',
				path: ['grip']
			}
		)
		.transform((raw): MeetLiftPlan => ({ ...raw, exercise: exercises[raw.exercise] as MainLift }));

/** Meet day always runs squat, then bench, then deadlift. */
const MeetDayFile = z.strictObject({
	timingNote: Note,
	lifts: z.tuple([meetLift('squat'), meetLift('bench'), meetLift('deadlift')])
}) satisfies z.ZodType<MeetDay, unknown>;

const PlannedDayFile = z.strictObject({
	date: CalendarDate,
	title: Note,
	note: Note.optional(),
	work: z.array(PrescriptionFile),
	meet: MeetDayFile.optional()
}) satisfies z.ZodType<PlannedDay, unknown>;

const PlannedWeek = z
	.strictObject({
		start: CalendarDate.refine((date) => isMonday(dayNumber(date)), 'a week starts on a Monday'),
		phase: z.enum(phases),
		note: Note.optional(),
		intensity: IntensityFile.optional(),
		days: z.array(PlannedDayFile)
	})
	.superRefine((week, context) => {
		week.days.forEach((day, index) => {
			if (week.phase !== 'meet-week') {
				if (day.meet !== undefined) {
					context.addIssue({
						code: 'custom',
						message: 'only meet week has a meet day',
						path: ['days', index, 'meet']
					});
				}
				day.work.forEach((item, itemIndex) => {
					if (item.kg !== undefined) {
						context.addIssue({
							code: 'custom',
							message: 'loads are planned only in meet week; other weeks go by RPE',
							path: ['days', index, 'work', itemIndex, 'kg']
						});
					}
				});
			}
			if (!containsDate(week, day.date)) {
				context.addIssue({
					code: 'custom',
					message: `${day.date} is outside the week of ${week.start}`,
					path: ['days', index, 'date']
				});
			}
			const previous = week.days[index - 1];
			if (previous !== undefined && previous.date >= day.date) {
				context.addIssue({
					code: 'custom',
					message: `${day.date} must come after ${previous.date}`,
					path: ['days', index, 'date']
				});
			}
		});
	});

const TrainingWeekFile = PlannedWeek.transform((week): TrainingWeek => ({
	...week,
	days: week.days.map((day) => ({
		...day,
		work: day.work.map((item) => {
			const rpe = plannedRpe(item.exercise, week.intensity, item.rpe);
			return rpe === item.rpe ? item : { ...item, rpe };
		})
	}))
}));

export const ProgramWeeks = z
	.array(TrainingWeekFile)
	.nonempty()
	.superRefine((weeks, context) => {
		weeks.forEach((week, index) => {
			const previous = weeks[index - 1];
			if (previous !== undefined && daysBetween(previous.start, week.start) !== 7) {
				context.addIssue({
					code: 'custom',
					message: `the week of ${week.start} must directly follow the week of ${previous.start}`,
					path: [index, 'start']
				});
			}
		});
	});

const TrainingBlockFile = z.strictObject({
	name: Note,
	predicted: z.boolean().default(false),
	note: Note.optional(),
	weeks: ProgramWeeks
}) satisfies z.ZodType<TrainingBlock, unknown>;

/** Every plan in order, oldest first. A block starts after the one before it ends. */
export const ProgramBlocks = z
	.array(TrainingBlockFile)
	.nonempty()
	.superRefine((blocks, context) => {
		blocks.forEach((block, index) => {
			const previous = blocks[index - 1];
			if (previous === undefined) return;
			const lastWeek = previous.weeks[previous.weeks.length - 1]!;
			if (daysBetween(lastWeek.start, block.weeks[0].start) < 7) {
				context.addIssue({
					code: 'custom',
					message: `${block.name} must start after ${previous.name} ends`,
					path: [index, 'weeks', 0, 'start']
				});
			}
		});
	});
