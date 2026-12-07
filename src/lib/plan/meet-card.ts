import { formatWeekdayDate, type CalendarDate } from '#lib/calendar-date.js';
import {
	describeCount,
	describeGear,
	describeLiftGrip,
	describeMinutesOut,
	gearFor,
	isBarWarmUp,
	type MeetDay,
	type MeetLiftPlan,
	type TrainingWeek,
	type WarmUp
} from './training-week.js';
import {
	barLabels,
	COLLAR_NOTE,
	describeLoad,
	EMPTY_BAR_LABEL,
	isEmptyBar,
	plates,
	platesPerSide,
	totalKg,
	type BarSetup,
	type Kilograms,
	type Plate
} from './plates.js';

export type DisplayedBarLoad = {
	readonly surface: 'session' | 'meet-day';
	readonly date: CalendarDate;
	readonly exerciseId: string;
	readonly kg: Kilograms;
	readonly setup: BarSetup;
	readonly plates: readonly Plate[];
	readonly barLabel: string;
};

export type MeetCardRow = {
	readonly kind: 'movement' | 'bar' | 'attempt' | 'option';
	readonly label: string;
	readonly loadText: string;
	readonly minutesOut: string;
	readonly gear: string;
	readonly plates: readonly Plate[];
	readonly kg?: Kilograms;
	readonly setup?: BarSetup;
	readonly barLabel?: string;
	readonly note?: string;
	readonly optionWhen?: string;
};

export type MeetCardLift = {
	readonly name: string;
	readonly gripNote?: string;
	readonly note?: string;
	readonly rows: readonly MeetCardRow[];
	readonly thirdNote: string;
};

export type MeetCard = {
	readonly title: string;
	readonly subtitle: string;
	readonly barLabel: string;
	readonly collarNote: string;
	readonly lifts: readonly MeetCardLift[];
};

export const MEET_CARD_SUBTITLE =
	"Men's Raw 105 kg · Weigh-in 7:00–8:30 (>205.0 lb) · Lifting 9:00 AM · Hand in openers at weigh-in";

const attemptLabels = ['OPENER', '2nd', '3rd'] as const;

export function displayedBarLoads(week: TrainingWeek): DisplayedBarLoad[] {
	const rows: DisplayedBarLoad[] = [];
	for (const day of week.days) {
		for (const item of day.work) {
			if (item.kg === undefined) continue;
			rows.push(barLoad(day.date, item.exercise.id, item.kg, 'gym', 'session', barLabels.gym));
		}
		if (day.meet === undefined) continue;
		for (const lift of day.meet.lifts) {
			for (const set of lift.warmUps) {
				if (!isBarWarmUp(set)) continue;
				if (isEmptyBar(set.kg)) {
					rows.push({
						surface: 'meet-day',
						date: day.date,
						exerciseId: lift.exercise.id,
						kg: set.kg,
						setup: 'gym',
						plates: [],
						barLabel: EMPTY_BAR_LABEL
					});
					continue;
				}
				rows.push(barLoad(day.date, lift.exercise.id, set.kg, 'meet', 'meet-day', barLabels.meet));
			}
			for (const attempt of lift.attempts) {
				rows.push(
					barLoad(day.date, lift.exercise.id, attempt.kg, 'meet', 'meet-day', barLabels.meet)
				);
				for (const option of attempt.options) {
					rows.push(
						barLoad(day.date, lift.exercise.id, option.kg, 'meet', 'meet-day', barLabels.meet)
					);
				}
			}
		}
	}
	return rows;
}

function barLoad(
	date: CalendarDate,
	exerciseId: string,
	kg: Kilograms,
	setup: BarSetup,
	surface: DisplayedBarLoad['surface'],
	barLabel: string
): DisplayedBarLoad {
	const side = platesPerSide(kg, setup);
	if (side === undefined) {
		throw new Error(`cannot build ${kg} kg on the ${setup} bar`);
	}
	return { surface, date, exerciseId, kg, setup, plates: side, barLabel };
}

export function rowAddsUp(row: DisplayedBarLoad): boolean {
	return Math.abs(totalKg(row.plates, row.setup) - row.kg) < 1e-9;
}

export function meetWeekOf(weeks: readonly TrainingWeek[]): TrainingWeek {
	const week = weeks.find((item) => item.phase === 'meet-week');
	if (week === undefined) throw new Error('no meet week in the plan');
	return week;
}

export function meetDayOf(week: TrainingWeek): {
	readonly date: CalendarDate;
	readonly meet: MeetDay;
} {
	const day = week.days.find((item) => item.meet !== undefined);
	if (day?.meet === undefined) throw new Error('meet week has no meet day');
	return { date: day.date, meet: day.meet };
}

export function meetCard(week: TrainingWeek, meetName: string, meetDate: CalendarDate): MeetCard {
	const { meet } = meetDayOf(week);
	return {
		title: `${meetName.toUpperCase()} · ${formatWeekdayDate(meetDate).replace(',', '').toUpperCase()}`,
		subtitle: MEET_CARD_SUBTITLE,
		barLabel: barLabels.meet,
		collarNote: COLLAR_NOTE,
		lifts: meet.lifts.map(cardLift)
	};
}

function cardLift(lift: MeetLiftPlan): MeetCardLift {
	const lastBar = lift.warmUps.findLastIndex(isBarWarmUp);
	const rows: MeetCardRow[] = [];
	lift.warmUps.forEach((set, index) => {
		rows.push(warmUpRow(set, index, lastBar, lift));
	});
	lift.attempts.forEach((attempt, index) => {
		rows.push({
			kind: 'attempt',
			label: attemptLabels[index]!,
			loadText: describeLoad(attempt.kg),
			minutesOut: '',
			gear: describeGear(gearFor(attempt.kg, lift.gear)),
			plates: platesPerSide(attempt.kg, 'meet') ?? [],
			kg: attempt.kg,
			setup: 'meet',
			barLabel: barLabels.meet,
			note: attempt.note
		});
		for (const option of attempt.options) {
			rows.push({
				kind: 'option',
				label: 'or',
				loadText: describeLoad(option.kg),
				minutesOut: '',
				gear: describeGear(gearFor(option.kg, lift.gear)),
				plates: platesPerSide(option.kg, 'meet') ?? [],
				kg: option.kg,
				setup: 'meet',
				barLabel: barLabels.meet,
				optionWhen: option.when
			});
		}
	});
	const third = lift.attempts[2];
	const thirdNote = third.options
		.map((option) => `${describeLoad(option.kg)} ${option.when}`)
		.join(' · ');
	return {
		name: lift.exercise.name.toUpperCase(),
		gripNote: describeLiftGrip(lift),
		note: lift.note,
		rows,
		thirdNote: thirdNote === '' ? '' : `3rd: ${thirdNote}`
	};
}

function warmUpLabel(set: WarmUp, index: number, lastBar: number): string {
	if (!isBarWarmUp(set)) return `${set.name} ×${describeCount(set.reps)}`;
	if (isEmptyBar(set.kg)) return `Bar ×${describeCount(set.reps)}`;
	return `×${describeCount(set.reps)}`;
}

function warmUpRow(set: WarmUp, index: number, lastBar: number, lift: MeetLiftPlan): MeetCardRow {
	const label = warmUpLabel(set, index, lastBar);
	const minutesOut = describeMinutesOut(set.minutesBeforeOpener);
	if (!isBarWarmUp(set)) {
		return {
			kind: 'movement',
			label,
			loadText: '',
			minutesOut,
			gear: '',
			plates: [],
			note: set.note
		};
	}
	if (isEmptyBar(set.kg)) {
		return {
			kind: 'bar',
			label,
			loadText: describeLoad(set.kg),
			minutesOut,
			gear: '',
			plates: [],
			kg: set.kg,
			setup: 'gym',
			barLabel: EMPTY_BAR_LABEL,
			note: set.note
		};
	}
	return {
		kind: 'bar',
		label,
		loadText: `${describeLoad(set.kg)} × ${describeCount(set.reps)}`,
		minutesOut,
		gear: describeGear(gearFor(set.kg, lift.gear)),
		plates: platesPerSide(set.kg, 'meet') ?? [],
		kg: set.kg,
		setup: 'meet',
		barLabel: barLabels.meet,
		note: set.note
	};
}

const plateInitial: { readonly [C in Plate['color']]: string } = {
	red: 'R',
	blue: 'B',
	yellow: 'Y',
	green: 'G',
	white: 'W',
	black: 'K',
	chrome: 'C'
};

const plateFill: { readonly [C in Plate['color']]: string } = {
	red: '#d62828',
	blue: '#1d4ed8',
	yellow: '#facc15',
	green: '#16a34a',
	white: '#f5f5f5',
	black: '#111111',
	chrome: '#a3a3a3'
};

const plateInk: { readonly [C in Plate['color']]: string } = {
	red: '#fff',
	blue: '#fff',
	yellow: '#000',
	green: '#fff',
	white: '#000',
	black: '#fff',
	chrome: '#000'
};

function chip(plate: Plate): string {
	const letter = plateInitial[plate.color];
	const fill = plateFill[plate.color];
	const ink = plateInk[plate.color];
	return `<span class="chip" style="background:${fill};color:${ink}">${letter}</span>`;
}

export function meetCardHtml(card: MeetCard): string {
	const lifts = card.lifts
		.map((lift) => {
			const body = lift.rows
				.filter((row) => row.kind !== 'option')
				.map((row) => {
					const opener = row.label === 'OPENER';
					const plates =
						row.kind === 'movement'
							? ''
							: row.plates.length === 0
								? '<span class="empty">empty bar, no collars</span>'
								: row.plates.map(chip).join('');
					return `<tr class="${opener ? 'opener' : ''}">
						<td class="set">${escape(row.label)}</td>
						<td class="num">${escape(row.kg === undefined ? '' : String(row.kg))}</td>
						<td class="num">${escape(poundsOf(row.kg))}</td>
						<td class="time">${escape(row.minutesOut)}</td>
						<td class="plates">${plates}</td>
						<td class="gear">${escape(row.gear)}</td>
					</tr>`;
				})
				.join('');
			const third = lift.thirdNote === '' ? '' : `<p class="third">${escape(lift.thirdNote)}</p>`;
			const grip =
				lift.gripNote === undefined ? '' : `<p class="grip">${escape(lift.gripNote)}</p>`;
			return `<section>
				<h2>${escape(lift.name)}</h2>
				${grip}
				<table>
					<colgroup>
						<col style="width:28%"><col style="width:7%"><col style="width:7%">
						<col style="width:14%"><col style="width:26%"><col style="width:18%">
					</colgroup>
					<thead><tr>
						<th>Set</th><th>kg</th><th>lb</th><th>Min to opener</th><th>Plates per side</th><th>Gear</th>
					</tr></thead>
					<tbody>${body}</tbody>
				</table>
				${third}
			</section>`;
		})
		.join('');

	const legend = plates
		.map((plate) => `${chip(plate)} <span class="legend-kg">${plate.kg} kg</span>`)
		.join('');

	return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${escape(card.title)}</title>
<style>
  @page { size: letter; margin: 0; }
  * { box-sizing: border-box; }
  html { margin: 0; padding: 0; }
  body {
    margin: 0;
    padding: 0.24in;
    font: 13px/1.28 "DejaVu Sans", Arial, sans-serif;
    color: #111;
    background: #fff;
  }
  h1 { margin: 0; text-align: center; font-size: 24px; }
  .sub { margin: 4px 0 0; text-align: center; color: #333; font-size: 12px; }
  .banner {
    margin: 6px 0 0;
    text-align: center;
    font-size: 16px;
    font-weight: 700;
    letter-spacing: 0.01em;
  }
  section { margin-top: 14px; }
  section:first-of-type { margin-top: 8px; }
  h2 { margin: 0 0 3px; font-size: 16.5px; }
  .grip { margin: 0 0 3px; font-size: 12px; color: #333; }
  table { width: 100%; border-collapse: collapse; table-layout: fixed; }
  th, td { text-align: left; padding: 3px 7px 3px 0; vertical-align: middle; }
  th { color: #555; font-size: 11px; font-weight: 700; }
  td.set { white-space: nowrap; }
  td.set, td.num { font-variant-numeric: tabular-nums; }
  .opener td { font-weight: 700; background: #fff3c4; }
  .time { color: #333; white-space: nowrap; }
  .gear { font-size: 12px; white-space: nowrap; }
  .plates { white-space: nowrap; }
  .chip {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 1.65em;
    height: 1.5em;
    margin-right: 3px;
    padding: 0 6px;
    border: 1.25px solid #333;
    border-radius: 4px;
    font-size: 12.5px;
    font-weight: 700;
    text-align: center;
    line-height: 1;
    vertical-align: middle;
  }
  .empty { color: #666; }
  .third { margin: 2px 0 0; font-size: 12px; font-style: italic; color: #444; }
  .foot {
    margin-top: 8px;
    padding-top: 6px;
    border-top: 1px solid #333;
  }
  .footer { margin: 0; font-size: 12px; color: #333; }
  .legend { margin: 3px 0 0; }
  .legend-kg { margin-right: 15px; font-size: 12.5px; }
</style>
</head>
<body>
  <h1>${escape(card.title)}</h1>
  <p class="sub">${escape(card.subtitle)}</p>
  <p class="banner">${escape(card.collarNote)}</p>
  ${lifts}
  <div class="foot">
    <p class="footer">Fly = 2nd at RPE ≤7.5 · Grind = RPE 9+  ·  3–5 min between sets · last warm-up 8–10 min out</p>
    <p class="legend">${legend}</p>
  </div>
</body>
</html>
`;
}

function poundsOf(kg: Kilograms | undefined): string {
	if (kg === undefined) return '';
	const text = describeLoad(kg);
	const match = text.match(/\((.+) lb\)/);
	return match?.[1] ?? '';
}

function escape(text: string): string {
	return text
		.replaceAll('&', '&amp;')
		.replaceAll('<', '&lt;')
		.replaceAll('>', '&gt;')
		.replaceAll('"', '&quot;');
}
