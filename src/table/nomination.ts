// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { changeSeat, playerNameAt, type Game, type Seat, type SeatId } from "./game";
import { isAliveForPlayers } from "./life";
import { dayNumber, phaseThatCounts } from "./stage";
import { endTime, LATE_HAND_MS, lockTime, type Timetable } from "./timetable";

/** Hands count only from the start of the vote, which is "voting". */
export type NominationState = "entered" | "voting" | "closed";

/** Index into the nominations of the whole game, oldest first. */
export type NominationIndex = number;

/**
 * Counts the attempts at a vote in the Room: every Nomination begins one, and so does aborting its
 * vote. A hand belongs to the one its Player saw.
 */
export type VoteAttempt = number;

/** A Seat without a Vote has not raised its hand and would count once. */
interface Vote {
  readonly seat: SeatId;
  readonly raised: boolean;
  /** How many votes the raised hand counts as. */
  readonly weight: number;
  /** The Moderator set the hand, which then stands also for a Seat that cannot vote. */
  readonly byModerator?: boolean;
}

interface StoredNomination {
  /** The number of the day it was made on. */
  readonly day: number;
  readonly nominator: SeatId;
  readonly nominee: SeatId;
  readonly state: NominationState;
  readonly votes: readonly Vote[];
  /** Who sat on each Seat, as of entering the nomination and then of closing its vote. */
  readonly names: Readonly<Record<SeatId, string>>;
  /** Only while a vote in turn runs. */
  readonly timetable?: Timetable;
  /** Set when the vote closes, so that a later death does not change its votes needed. */
  readonly livingAtClose?: number;
  /** Set when the vote closes: the dead Seats whose raised hand in it spends their last vote. */
  readonly lastVotesOf?: readonly SeatId[];
}

/** Only the functions here change it, and others read it through them. */
export interface NominationRecord {
  /** Earlier days stay, because their votes can still be corrected. */
  readonly nominations: readonly StoredNomination[];
  /** The latest one, which an open nomination is always at. */
  readonly voteAttempt: VoteAttempt;
}

export interface SeatLastVote {
  /** By the Moderator's hand; a vote spent by voting is read from the nominations. */
  readonly lastVoteTaken?: boolean;
}

/** While the nomination is open, the one who sits there now; in a closed one, who sat there. */
export interface NamedSeat {
  readonly seat: SeatId;
  readonly playerName: string;
}

export interface RaisedHand extends NamedSeat {
  readonly weight: number;
}

/** A nomination with its vote as it stands now, corrections included. */
export interface Nomination {
  readonly nominator: NamedSeat;
  readonly nominee: NamedSeat;
  readonly state: NominationState;
  readonly hands: readonly RaisedHand[];
  /** The sum of the weights of the hands that count; none before the vote. */
  readonly votes: number;
  /**
   * Of an open vote by the living now, of a closed one by the living when it closed; missing when
   * the Rulebook asks for no minimum.
   */
  readonly needed?: number;
  /** Only while a vote in turn runs. */
  readonly timetable?: Timetable;
}

/** What one Seat did in one nomination. */
export interface SeatVote {
  readonly nomination: NominationIndex;
  readonly day: number;
  readonly nominatorName: string;
  readonly nomineeName: string;
  readonly raised: boolean;
  readonly weight: number;
}

/** What a Player can do with their hand in the open nomination, or why they can do nothing. */
export type OwnHand =
  | "canRaise" | "canLower"
  /** Locked by the Pointer. */
  | "standsRaised" | "standsLowered"
  | "cannotVote";

export type Nominate = { type: "nominate"; nominator: SeatId; nominee: SeatId };
export type CancelNomination = { type: "cancelNomination" };
/** Only a vote in turn uses the pace, which is the Moderator's setting, and the start. */
export type StartVote = { type: "startVote"; pace: number; start: number };
/** Ends the pointer early; the vote does not count, but the nomination stands. */
export type AbortVote = { type: "abortVote" };
export type CloseVote = { type: "closeVote" };
/** Before and after closing, for any day, because Abilities and mistakes need it. */
export type ChangeVote = {
  type: "changeVote";
  nomination: NominationIndex;
  seat: SeatId;
  raised?: boolean;
  weight?: number;
};
export type ChangeLastVote = { type: "changeLastVote"; seat: SeatId; spent: boolean };
export type RaiseHand = { type: "raiseHand"; raised: boolean; attempt: VoteAttempt };

/** The latest nomination of the current day, whatever its state. */
export function currentNomination(game: Game, now: number): Nomination | undefined {
  const current = storedCurrent(game);
  return current && readNomination(game, current, now);
}

/** Oldest first, the open one included. */
export function todaysNominations(game: Game, now: number): Nomination[] {
  const phase = phaseThatCounts(game);
  if (phase?.kind !== "day") return [];
  return game.nominations
    .filter((nomination) => nomination.day === phase.number)
    .map((nomination) => readNomination(game, nomination, now));
}

/** Of the whole game, oldest first. */
export function closedNominations(game: Game): Nomination[] {
  return storedClosed(game).map((nomination) => readNomination(game, nomination, Infinity));
}

/** In every nomination of the game, oldest first. */
export function votesOf(game: Game, seat: SeatId): SeatVote[] {
  return game.nominations.map((nomination, index) => {
    const { raised, weight } = voteOf(nomination, seat);
    return {
      nomination: index,
      day: nomination.day,
      nominatorName: nameIn(game, nomination, nomination.nominator),
      nomineeName: nameIn(game, nomination, nomination.nominee),
      raised,
      weight,
    };
  });
}

/** Replaces a closed nomination in the centre, and an open one as well. */
export function nominate(game: Game, { nominator, nominee }: Nominate): Game {
  const day = dayNumber(game);
  const names = namesOf(game);
  const nomination: StoredNomination = {
    day, nominator, nominee, state: "entered", votes: [], names,
  };
  const nominations = [...storedClosed(game), nomination];
  return { ...game, nominations, voteAttempt: game.voteAttempt + 1 };
}

/** A vote not closed does not count, so nothing of the open nomination stays. */
export function cancelNomination(game: Game): Game {
  return { ...game, nominations: storedClosed(game) };
}

export function startVote(game: Game, { pace, start }: StartVote): Game {
  const current = storedCurrent(game);
  const isInTurn = current !== undefined && game.rulebook?.voting.order === "inTurn";
  const timetable: Timetable | undefined = isInTurn
    ? { start, pace, order: turnOrder(game, current.nominee) }
    : undefined;
  const votes = current && votesAtStart(game, current);
  return changeCurrent(game, "entered", { state: "voting", votes, timetable });
}

/** Only while a vote in turn runs. */
export function runningTimetable(game: Game): Timetable | undefined {
  return storedCurrent(game)?.timetable;
}

/** Closes a vote in turn once its time is over. */
export function closeVoteInTime(game: Game, now: number): Game {
  const timetable = runningTimetable(game);
  const isOver = timetable !== undefined && endTime(timetable) <= now;
  return isOver ? closeVote(game) : game;
}

export function abortVote(game: Game): Game {
  const change = { state: "entered", votes: [], timetable: undefined } as const;
  const aborted = changeCurrent(game, "voting", change);
  return aborted === game ? game : { ...aborted, voteAttempt: game.voteAttempt + 1 };
}

/** For a page opened while one runs, because Seats have passed with nobody connected. */
export function abortVoteInTurn(game: Game): Game {
  return runningTimetable(game) === undefined ? game : abortVote(game);
}

/**
 * Nobody dies by it; the Moderator enters every execution. From here on a Seat deleted or handed
 * over changes nothing in it.
 */
export function closeVote(game: Game): Game {
  const livingAtClose = livingForPlayers(game);
  const lastVotesOf = game.seats.filter((seat) => !isAliveForPlayers(seat)).map(({ id }) => id);
  const names = { ...storedCurrent(game)?.names, ...namesOf(game) };
  return changeCurrent(game, "voting", {
    state: "closed", livingAtClose, lastVotesOf, names, timetable: undefined,
  });
}

export function changeVote(game: Game, { nomination, seat, raised, weight }: ChangeVote): Game {
  const nominations = game.nominations.map((other, index) =>
    index === nomination
      ? withVote(withNewNames(game, other), seat, { raised, weight, byModerator: true })
      : other,
  );
  return { ...game, nominations };
}

/**
 * Leaves out the Pointer, whose locks depend on the time. Undefined without an open nomination.
 * Lowering needs no vote, because a hand raised before the vote was taken away would be stuck
 * otherwise.
 */
export function ownHand(game: Game, seatId: SeatId): OwnHand | undefined {
  const seat = game.seats.find((other) => other.id === seatId);
  const nomination = storedCurrent(game);
  if (seat === undefined || nomination === undefined) return undefined;
  if (nomination.state === "closed") return undefined;
  const { raised } = voteOf(nomination, seatId);
  if (raised) return "canLower";
  /** Admitted during the vote in turn, so only the Moderator can give it a vote. */
  const isLeftOut = nomination.timetable?.order.includes(seatId) === false;
  return isLeftOut || !canVote(game, seat) ? "cannotVote" : "canRaise";
}

/** By the Player, arriving now; the same game when it is too late or the hand cannot do that. */
export function raiseHand(
  game: Game, seat: SeatId, { raised, attempt }: RaiseHand, now: number,
): Game {
  const nomination = storedCurrent(game);
  const needed: OwnHand = raised ? "canRaise" : "canLower";
  if (nomination === undefined || attempt !== game.voteAttempt) return game;
  if (ownHand(game, seat) !== needed) return game;
  const { timetable } = nomination;
  const isTooLate = timetable !== undefined && now > lockTime(timetable, seat) + LATE_HAND_MS;
  if (isTooLate) return game;
  const changed = withVote(nomination, seat, { raised });
  return changeCurrent(game, nomination.state, changed);
}

export function canVote(game: Game, seat: Seat): boolean {
  if (isAliveForPlayers(seat) || game.rulebook?.voting.deadVotes === "unlimited") return true;
  return lastVoteOf(game, seat) === "available";
}

/** Undefined when the Rulebook gives the dead no vote that can be used up. */
export function lastVoteOf(game: Game, seat: Seat): "available" | "spent" | undefined {
  const deadVotes = game.rulebook?.voting.deadVotes;
  if (deadVotes !== "onePerDeath" && deadVotes !== "onePerGame") return undefined;
  return isLastVoteSpent(game, seat) ? "spent" : "available";
}

/** Giving it back settles only the votes that spent it; a hand raised later in others counts. */
export function changeLastVote(game: Game, { seat: id, spent }: ChangeLastVote): Game {
  const seat = game.seats.find((other) => other.id === id);
  if (seat === undefined || isLastVoteSpent(game, seat) === spent) return game;
  if (spent) return changeSeat(game, id, (other) => ({ ...other, lastVoteTaken: true }));
  return withoutClaims(game, id, (nomination) => spendsLastVote(nomination, id));
}

/** For a Player returning to life: no earlier vote touches the last vote of their next death. */
export function renewLastVote(game: Game, seat: SeatId): Game {
  if (game.rulebook?.voting.deadVotes !== "onePerDeath") return game;
  return withoutClaims(game, seat, () => true);
}

/** For a Seat given to someone else: a hand shown before the vote was the opinion of its Player. */
export function withoutOpinionOf(game: Game, seat: SeatId): Game {
  const current = storedCurrent(game);
  if (current === undefined || voteOf(current, seat).byModerator) return game;
  const lowered = withVote(current, seat, { raised: false });
  return changeCurrent(game, "entered", lowered);
}

/** For a Seat being deleted: its hand leaves an open vote, and its last name is kept. */
export function withoutOpenVoteOf(game: Game, { id, playerName }: Seat): Game {
  const nominations = game.nominations.map((nomination) => {
    if (nomination.state === "closed") return nomination;
    const votes = nomination.votes.filter((vote) => vote.seat !== id);
    const names = { ...nomination.names, [id]: playerName };
    return { ...nomination, votes, names };
  });
  return { ...game, nominations };
}

function readNomination(game: Game, nomination: StoredNomination, now: number): Nomination {
  const named = (seat: SeatId): NamedSeat => ({
    seat, playerName: nameIn(game, nomination, seat),
  });
  const { state, timetable } = nomination;
  const hands = nomination.votes
    .filter((vote) => vote.raised)
    .map(({ seat, weight }) => ({ ...named(seat), weight }));
  return {
    nominator: named(nomination.nominator),
    nominee: named(nomination.nominee),
    state,
    hands,
    votes: hands
        .filter((hand) => isCounted(nomination, hand.seat, now))
        .reduce((sum, hand) => sum + hand.weight, 0),
    needed: votesNeeded(game, nomination),
    timetable,
  };
}

/** In a vote in turn, the hand of a Seat counts only once the Pointer has reached it. */
function isCounted(
  { state, timetable }: StoredNomination, seat: SeatId, now: number,
): boolean {
  if (state === "entered") return false;
  return timetable === undefined || lockTime(timetable, seat) <= now;
}

function votesNeeded(game: Game, { livingAtClose }: StoredNomination): number | undefined {
  const living = livingAtClose ?? livingForPlayers(game);
  switch (game.rulebook?.voting.needed) {
    case "atLeastHalf":
      return Math.ceil(living / 2);
    case "moreThanHalf":
      return Math.floor(living / 2) + 1;
    default:
      return undefined;
  }
}

/** Counts a Pending Death as alive, because the number would give the death away otherwise. */
function livingForPlayers(game: Game): number {
  return game.seats.filter(isAliveForPlayers).length;
}

function storedCurrent(game: Game): StoredNomination | undefined {
  const latest = game.nominations.at(-1);
  const phase = phaseThatCounts(game);
  const isToday = phase?.kind === "day" && latest?.day === phase.number;
  return isToday ? latest : undefined;
}

function storedClosed({ nominations }: Game): StoredNomination[] {
  return nominations.filter((nomination) => nomination.state === "closed");
}

/** The same game when the current nomination is not in that state. */
function changeCurrent(
  game: Game, from: NominationState, change: Partial<StoredNomination>,
): Game {
  const current = storedCurrent(game);
  if (current?.state !== from) return game;
  const nominations = game.nominations.map((nomination) =>
    nomination === current ? { ...nomination, ...change } : nomination,
  );
  return { ...game, nominations };
}

function nameIn(game: Game, { state, names }: StoredNomination, seat: SeatId): string {
  const nameNow = state === "closed" ? undefined : playerNameAt(game.seats, seat);
  return nameNow ?? names[seat];
}

function namesOf({ seats }: Game): Record<SeatId, string> {
  return Object.fromEntries(seats.map(({ id, playerName }) => [id, playerName]));
}

/** A Seat added since the vote closed may get a vote in it as well. */
function withNewNames(game: Game, nomination: StoredNomination): StoredNomination {
  const names = { ...namesOf(game), ...nomination.names };
  return { ...nomination, names };
}

/** A Seat may have lost its vote since its Player raised the hand. */
function votesAtStart(game: Game, { votes }: StoredNomination): Vote[] {
  return votes.map((vote) => {
    const mayVote = game.seats.some((seat) => seat.id === vote.seat && canVote(game, seat));
    return vote.byModerator || mayVote ? vote : { ...vote, raised: false };
  });
}

/** Clockwise from the Seat after the nominated one, ending at it. */
function turnOrder(game: Game, nominee: SeatId): SeatId[] {
  const seats = game.seats.map((seat) => seat.id);
  const after = seats.indexOf(nominee) + 1;
  return [...seats.slice(after), ...seats.slice(0, after)];
}

function voteOf({ votes }: StoredNomination, seat: SeatId): Vote {
  return votes.find((vote) => vote.seat === seat) ?? { seat, raised: false, weight: 1 };
}

function withVote(
  nomination: StoredNomination,
  seat: SeatId,
  change: Partial<Omit<Vote, "seat">>,
): StoredNomination {
  const before = voteOf(nomination, seat);
  const vote: Vote = {
    seat,
    raised: change.raised ?? before.raised,
    weight: change.weight ?? before.weight,
    byModerator: change.raised === undefined ? before.byModerator : change.byModerator,
  };
  const isKnown = nomination.votes.some((other) => other.seat === seat);
  const votes = isKnown
    ? nomination.votes.map((other) => (other.seat === seat ? vote : other))
    : [...nomination.votes, vote];
  return { ...nomination, votes };
}

/** Read from the closed votes, so that correcting one gives the last vote back or spends it. */
function isLastVoteSpent(game: Game, { id, lastVoteTaken }: Seat): boolean {
  const isSpentByVoting = game.nominations.some((nomination) => spendsLastVote(nomination, id));
  return lastVoteTaken === true || isSpentByVoting;
}

function spendsLastVote(nomination: StoredNomination, seat: SeatId): boolean {
  return claims(nomination, seat) && voteOf(nomination, seat).raised;
}

function claims({ lastVotesOf }: StoredNomination, seat: SeatId): boolean {
  return lastVotesOf?.includes(seat) ?? false;
}

function withoutClaims(
  game: Game,
  seat: SeatId,
  isSettled: (nomination: StoredNomination) => boolean,
): Game {
  const nominations = game.nominations.map((nomination) =>
    claims(nomination, seat) && isSettled(nomination)
      ? { ...nomination, lastVotesOf: nomination.lastVotesOf?.filter((other) => other !== seat) }
      : nomination,
  );
  const settled = { ...game, nominations };
  return changeSeat(settled, seat, (other) => ({ ...other, lastVoteTaken: undefined }));
}
