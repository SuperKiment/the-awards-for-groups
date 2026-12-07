import { m } from '#lib/paraglide/messages.js';
import type { Phase } from '#lib/server/events.js';

/** Libellé traduit de chaque phase. */
export const phaseLabels: Record<Phase, () => string> = {
	draft: () => m.phase_draft(),
	nominations: () => m.phase_nominations(),
	voting: () => m.phase_voting(),
	closed: () => m.phase_closed(),
	reveal: () => m.phase_reveal()
};
