export const exerciseIds = [
	'squat',
	'bench',
	'deadlift',
	'rfe-lunge',
	'lat-pullover',
	'chest-supported-row',
	'bird-dog-row',
	'hamstring-curl',
	'seated-cable-row',
	'triceps-pressdown',
	'straight-arm-pulldown',
	'lat-pulldown',
	'reverse-nordic',
	'copenhagen',
	'ir-pull-apart',
	'dip',
	'pull-up',
	'back-extension',
	'curl',
	'leg-press',
	'quad-extension',
	'seated-pin-press',
	'incline-dumbbell-press',
	'back-supported-tricep-extension',
	'half-kneeling-pallof-press',
	'hammer-strength-prone-row',
	'side-plank'
] as const;

export type ExerciseId = (typeof exerciseIds)[number];

export type LoadKind = 'weight' | 'bodyweight' | 'added-to-bodyweight' | 'band';

export type Variation = {
	readonly id: string;
	readonly label: string;
	readonly load?: LoadKind;
};

export type Measure = 'reps' | 'seconds';

type ExerciseShape = {
	readonly id: ExerciseId;
	readonly name: string;
	readonly variations: readonly Variation[];
};

export type MainLift = ExerciseShape & {
	readonly category: 'main-lift';
};

export type Accessory = ExerciseShape & {
	readonly category: 'accessory';
	readonly load: LoadKind;
	readonly measure: Measure;
	readonly unilateral: boolean;
};

export type Exercise = MainLift | Accessory;

/**
 * Barbell lifts are loaded with kilo plates, so their loads read kg first with lb
 * in parentheses. Machine, cable, and dumbbell accessories stay in lb.
 */
export function isBarbellLift(exercise: Exercise): boolean {
	return exercise.category === 'main-lift' || exercise.id === 'seated-pin-press';
}

export function loadKindOf(exercise: Exercise, variation?: Variation): LoadKind {
	return variation?.load ?? (exercise.category === 'main-lift' ? 'weight' : exercise.load);
}

export function measureOf(exercise: Exercise): Measure {
	return exercise.category === 'main-lift' ? 'reps' : exercise.measure;
}

export function isUnilateral(exercise: Exercise): boolean {
	return exercise.category === 'accessory' && exercise.unilateral;
}

export function findVariation(exercise: Exercise, id: string): Variation | undefined {
	return exercise.variations.find((variation) => variation.id === id);
}

export function variationIndex(exercise: Exercise, variation: Variation | undefined): number {
	return Math.max(
		0,
		exercise.variations.findIndex((known) => known.id === variation?.id)
	);
}

const mainLift = <Id extends ExerciseId>(
	id: Id,
	name: string,
	variations: Variation[]
): MainLift & { readonly id: Id } => ({ id, name, category: 'main-lift', variations });

const accessory = <Id extends ExerciseId>(
	id: Id,
	name: string,
	options: Partial<Pick<Accessory, 'load' | 'measure' | 'unilateral' | 'variations'>> = {}
): Accessory & { readonly id: Id } => ({
	id,
	name,
	category: 'accessory',
	load: options.load ?? 'weight',
	measure: options.measure ?? 'reps',
	unilateral: options.unilateral ?? false,
	variations: options.variations ?? []
});

export const exercises: { readonly [Id in ExerciseId]: Exercise & { readonly id: Id } } = {
	squat: mainLift('squat', 'Squat', [
		{ id: 'high-bar', label: 'High-bar' },
		{ id: 'low-bar-belted', label: 'Low-bar (belted)' },
		{ id: 'paused', label: 'Paused' }
	]),
	bench: mainLift('bench', 'Bench', [
		{ id: 'paused', label: 'Comp standard' },
		{ id: 'touch-and-go', label: 'Touch-and-go' },
		{ id: 'ring-finger-wider-grip', label: 'Ring finger wider grip' },
		{ id: 'middle-finger-feet-up', label: 'Middle finger wider grip, feet up' },
		{ id: 'middle-finger-touch-and-go', label: 'Middle finger wider grip, touch-and-go' }
	]),
	deadlift: mainLift('deadlift', 'Deadlift', [
		{ id: 'conventional', label: 'Conventional' },
		{ id: 'paused', label: 'Conventional paused' },
		{ id: 'sumo', label: 'Sumo' }
	]),
	'rfe-lunge': accessory('rfe-lunge', 'RFE lunge', {
		variations: [
			{ id: 'hand-support', label: 'With hand support' },
			{ id: 'no-hand-support', label: 'No hand support' }
		]
	}),
	'lat-pullover': accessory('lat-pullover', 'DB lat pullover (glute bridge)', {
		variations: [{ id: 'glute-bridge', label: 'In glute bridge' }]
	}),
	'chest-supported-row': accessory('chest-supported-row', 'Chest-supported row', {
		variations: [{ id: 'dumbbells', label: 'With dumbbells' }]
	}),
	'bird-dog-row': accessory('bird-dog-row', 'Bird dog row', {
		unilateral: true
	}),
	'hamstring-curl': accessory('hamstring-curl', 'Hamstring curl', {
		variations: [
			{ id: 'seated', label: 'Seated' },
			{ id: 'lying', label: 'Lying' }
		]
	}),
	'seated-cable-row': accessory('seated-cable-row', 'Seated cable row', {
		variations: [
			{ id: 'narrow-v-handle', label: 'Narrow V-handle' },
			{ id: 'wide-grip', label: 'Wide grip' }
		]
	}),
	'triceps-pressdown': accessory('triceps-pressdown', 'Cable triceps pressdown', {
		variations: [{ id: 'straight-bar', label: 'Straight bar' }]
	}),
	'straight-arm-pulldown': accessory('straight-arm-pulldown', 'Straight-arm pulldown', {
		variations: [{ id: 'straight-bar', label: 'Straight bar' }]
	}),
	'lat-pulldown': accessory('lat-pulldown', 'Lat pulldown'),
	'reverse-nordic': accessory('reverse-nordic', 'Banded reverse Nordic', {
		load: 'band'
	}),
	copenhagen: accessory('copenhagen', 'Copenhagen', {
		load: 'bodyweight',
		measure: 'seconds',
		unilateral: true
	}),
	'ir-pull-apart': accessory('ir-pull-apart', 'Banded IR pull-apart', {
		load: 'band'
	}),
	dip: accessory('dip', 'Weighted dip', { load: 'added-to-bodyweight' }),
	'pull-up': accessory('pull-up', 'Pull-up', { load: 'bodyweight' }),
	'back-extension': accessory('back-extension', 'Back extension'),
	curl: accessory('curl', 'Curl'),
	'leg-press': accessory('leg-press', 'Leg press'),
	'quad-extension': accessory('quad-extension', 'Quad extension'),
	'seated-pin-press': accessory('seated-pin-press', 'Seated pin press'),
	'incline-dumbbell-press': accessory('incline-dumbbell-press', 'Incline dumbbell press'),
	'back-supported-tricep-extension': accessory(
		'back-supported-tricep-extension',
		'Back-supported tricep extension'
	),
	'half-kneeling-pallof-press': accessory(
		'half-kneeling-pallof-press',
		'Half-kneeling Pallof press with rotation',
		{
			unilateral: true,
			variations: [{ id: 'band', label: 'Band', load: 'band' }]
		}
	),
	'hammer-strength-prone-row': accessory('hammer-strength-prone-row', 'Hammer Strength prone row', {
		variations: [
			{ id: 'wide-outer', label: 'Wide outer handles' },
			{ id: 'neutral-inner', label: 'Neutral inner handles' }
		]
	}),
	'side-plank': accessory('side-plank', 'Side plank with exhale and reach', {
		load: 'bodyweight',
		unilateral: true
	})
};
