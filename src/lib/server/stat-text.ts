import { m } from '#lib/paraglide/messages.js';
import type { Stat, StatKey } from './stats';

type Value = Stat['value'];
const n = (value: Value) => Number(value);

const texts: Record<StatKey, (value: Value) => string> = {
	total_voters: (v) => m.stat_total_voters({ count: n(v) }),
	voters: (v) => m.stat_voters({ count: n(v) }),
	abstentions: (v) => m.stat_abstentions({ count: n(v) }),
	share: (v) => m.stat_share({ pct: n(v) }),
	share_tie: (v) => m.stat_share_tie({ pct: n(v) }),
	margin: (v) => m.stat_margin({ count: n(v) }),
	tie: (v) => m.stat_tie({ count: n(v) }),
	nominations: (v) => m.stat_nominations({ count: n(v) }),
	names: (v) => m.stat_names({ count: n(v) }),
	photos: (v) => m.stat_photos({ count: n(v) }),
	proposers: (v) => m.stat_proposers({ count: n(v) }),
	proposers_tie: (v) => m.stat_proposers_tie({ count: n(v) }),
	dwell: (v) => m.stat_dwell({ seconds: n(v) }),
	last_vote: (v) => m.stat_last_vote({ time: String(v) }),
	oldest_vote: (v) => m.stat_oldest_vote({ time: String(v) }),
	most_hesitant: () => m.stat_most_hesitant(),
	fastest: () => m.stat_fastest(),
	busiest_nominations: () => m.stat_busiest_nominations()
};

/** Texte traduit d'un fait marquant, dans la langue de la requête. */
export const statText = (stat: Stat) => texts[stat.key](stat.value);
