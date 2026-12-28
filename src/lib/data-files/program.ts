import { z } from 'zod';
import { weightClass } from '#lib/competition/weight-class.js';
import type { Program } from '#lib/program.js';
import { exerciseIds, exercises } from '#lib/training/exercise.js';
import { CalendarDate, Pounds } from './primitives.js';

const Kilograms = z.number().positive();

export const ProgramFile = z
	.strictObject({
		therapyStart: z.strictObject({ date: CalendarDate, label: z.string().min(1) }),
		meet: z.strictObject({
			name: z.string().min(1),
			date: CalendarDate
		}),
		weightClasses: z.strictObject({ next: Kilograms }),
		bodyweightGoal: z
			.strictObject({
				meet: z.strictObject({ name: z.string().min(1), date: CalendarDate }),
				glideStart: z.strictObject({ date: CalendarDate, pounds: Pounds }),
				targetPounds: Pounds,
				bufferPounds: z.number().positive()
			})
			.refine(
				(goal) => goal.meet.date > goal.glideStart.date,
				'bodyweight goal meet must be after the glide start'
			),
		currentAccessories: z
			.array(z.enum(exerciseIds))
			.refine((ids) => new Set(ids).size === ids.length, 'lists an accessory twice')
			.refine(
				(ids) => ids.every((id) => exercises[id].category === 'accessory'),
				'lists a main lift as an accessory'
			)
	})
	.transform((raw): Program => ({
		therapyStart: raw.therapyStart,
		meet: raw.meet,
		weightClasses: {
			next: weightClass(raw.weightClasses.next)
		},
		bodyweightGoal: raw.bodyweightGoal,
		currentAccessories: raw.currentAccessories.map((id) => exercises[id])
	}));
