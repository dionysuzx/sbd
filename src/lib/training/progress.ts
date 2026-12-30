import { formatLongDate } from '#lib/calendar-date.js';
import { formatBarbellLoad, formatPounds, kilogramsOf } from '#lib/mass.js';
import {
	isBarbellLift,
	loadKindOf,
	measureOf,
	variationIndex,
	type Exercise,
	type Variation
} from './exercise.js';
import {
	describeLoad,
	describeVolume,
	loadPounds,
	type Count,
	type SetGroup
} from './set-group.js';
import type { Session } from './session.js';

export type ProgressPoint = {
	readonly session: Session;
	readonly value: number;
	readonly top: SetGroup;
	readonly groups: readonly SetGroup[];
};

export type ProgressSeries = {
	readonly count: Count;
	readonly label: string;
	readonly points: readonly ProgressPoint[];
};

function progressValue(exercise: Exercise, group: SetGroup): number {
	const pounds = loadPounds(group.load);
	if (pounds === undefined) return group.effort.count;
	return isBarbellLift(exercise) ? kilogramsOf(pounds) : pounds;
}

export function progressAxisLabel(exercise: Exercise): string {
	switch (loadKindOf(exercise)) {
		case 'weight':
			return isBarbellLift(exercise) ? 'Weight (kg)' : 'Weight (lb)';
		case 'added-to-bodyweight':
			return 'Added weight (lb)';
		default:
			return measureOf(exercise) === 'seconds' ? 'Hold (sec)' : 'Reps';
	}
}

const heaviest = (groups: readonly SetGroup[]) =>
	groups.reduce((best, group) =>
		(loadPounds(group.load) ?? group.effort.count) > (loadPounds(best.load) ?? best.effort.count)
			? group
			: best
	);

function chartsByWeight(exercise: Exercise): boolean {
	const kind = loadKindOf(exercise);
	return kind === 'weight' || kind === 'added-to-bodyweight';
}

function workingSets(session: Session): readonly SetGroup[] {
	return session.setGroups.filter((group) => {
		if (group.warmup) return false;
		return !chartsByWeight(session.exercise) || loadPounds(group.load) !== undefined;
	});
}

type TrendLine = {
	readonly count: Count;
	readonly variation: Variation | undefined;
	readonly points: ProgressPoint[];
};

export function progressSeries(exercise: Exercise, sessions: readonly Session[]): ProgressSeries[] {
	const lines = new Map<string, TrendLine>();
	const chronological = sessions.toSorted((a, b) => a.date.localeCompare(b.date));
	for (const session of chronological) {
		const groupsByTrend = Map.groupBy(workingSets(session), (group) =>
			JSON.stringify([group.effort.count, group.variation?.id])
		);
		for (const [key, groups] of groupsByTrend) {
			const top = heaviest(groups);
			const line = lines.get(key) ?? {
				count: top.effort.count,
				variation: top.variation,
				points: []
			};
			line.points.push({ session, value: progressValue(exercise, top), top, groups });
			lines.set(key, line);
		}
	}
	const unit = measureOf(exercise) === 'seconds' ? 'sec' : 'reps';
	return [...lines.values()]
		.toSorted(
			(a, b) =>
				a.count - b.count ||
				variationIndex(exercise, a.variation) - variationIndex(exercise, b.variation)
		)
		.map(({ count, points }) => ({ count, label: `${count} ${unit}`, points }));
}

export function headlineSet(session: Session): SetGroup {
	const working = workingSets(session);
	return working.length > 0 ? heaviest(working) : session.setGroups[0];
}

export type PointSummary = {
	readonly title: string;
	readonly lines: readonly string[];
	readonly details: readonly string[];
};

const unique = <T>(values: readonly T[]) => [...new Set(values)];

export function summarizePoint(point: ProgressPoint): PointSummary {
	const { top, groups, session } = point;
	const topPounds = loadPounds(top.load);
	const atTopLoad = groups.filter((group) => loadPounds(group.load) === topPounds);
	const lighter =
		topPounds === undefined
			? []
			: groups.filter((group) => (loadPounds(group.load) ?? 0) < topPounds);
	const lighterSets = [...Map.groupBy(lighter, (group) => loadPounds(group.load) ?? 0)]
		.sort(([a], [b]) => b - a)
		.map(([pounds, same]) => {
			const sets = same.reduce((total, group) => total + group.sets, 0);
			return `${sets} set${sets === 1 ? '' : 's'} at ${isBarbellLift(session.exercise) ? formatBarbellLoad(pounds) : `${formatPounds(pounds)} lb`}`;
		});
	const rpes = unique(atTopLoad.flatMap((group) => (group.rpe === undefined ? [] : [group.rpe])));
	const variations = unique(
		groups.flatMap((group) => (group.variation ? [group.variation.label] : []))
	);
	return {
		title: formatLongDate(session.date),
		lines: [
			describeLoad(top.load, session.exercise),
			unique(atTopLoad.map(describeVolume)).join(' · ')
		],
		details: [
			...(rpes.length > 0 ? [`RPE ${rpes.join(', ')}`] : []),
			...(lighterSets.length > 0 ? [`+ ${lighterSets.join(', ')}`] : []),
			...(variations.length > 0 ? [variations.join(', ')] : [])
		]
	};
}
