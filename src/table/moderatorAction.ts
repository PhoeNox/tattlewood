// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { changeChatSettings, type ChangeChatSettings } from "./changeChatSettings";
import { changeLife, type ChangeLife } from "./changeLife";
import { chooseGame, type ChooseGame } from "./chooseGame";
import { chooseWinner, type ChooseWinner } from "./chooseWinner";
import { dealRoles, type DealRoles } from "./dealRoles";
import type { Game } from "./game";
import { changeIdentity, type ChangeIdentity } from "./identity";
import { placeMarker, removeMarker, type PlaceMarker, type RemoveMarker } from "./markers";
import { newGame, type NewGame } from "./newGame";
import { nextPhase, type NextPhase } from "./nextPhase";
import { tickNightEntry, type TickNightEntry } from "./nightOrder";
import {
  abortVote, cancelNomination, changeLastVote, changeVote, closeVote, nominate, startVote,
  type AbortVote, type CancelNomination, type ChangeLastVote, type ChangeVote, type CloseVote,
  type Nominate, type StartVote,
} from "./nomination";
import { theModerator } from "./person";
import type { Random } from "./random";
import { revealEverything, type RevealEverything } from "./revealEverything";
import { deleteSeat, moveSeat, type DeleteSeat, type MoveSeat } from "./seats";
import { showRoles, type ShowRoles } from "./showRoles";
import { sendSnapshot, type SendSnapshot } from "./snapshot";
import { startTimer, stopTimer, type StartTimer, type StopTimer } from "./timer";
import { wishToSpeak, type WishToSpeak } from "./wishToSpeak";

export type ModeratorAction =
  | MoveSeat
  | DeleteSeat
  | ChooseGame
  | DealRoles
  | ChangeIdentity
  | ShowRoles
  | NextPhase
  | TickNightEntry
  | ChangeLife
  | ChangeLastVote
  | SendSnapshot
  | ChooseWinner
  | RevealEverything
  | NewGame
  | PlaceMarker
  | RemoveMarker
  | Nominate
  | CancelNomination
  | StartVote
  | CloseVote
  | AbortVote
  | ChangeVote
  | WishToSpeak
  | StartTimer
  | StopTimer
  | ChangeChatSettings;

type Apply<Action extends ModeratorAction> = (game: Game, action: Action, random: Random) => Game;
type ActionOf<Type> = Extract<ModeratorAction, { type: Type }>;

const appliers: { [Type in ModeratorAction["type"]]: Apply<ActionOf<Type>> } = {
  moveSeat,
  deleteSeat,
  chooseGame,
  dealRoles: (game, { roles }, random) => dealRoles(game, roles, random),
  changeIdentity,
  showRoles,
  nextPhase,
  tickNightEntry,
  changeLife,
  changeLastVote,
  sendSnapshot,
  chooseWinner,
  revealEverything,
  newGame,
  placeMarker,
  removeMarker,
  nominate,
  cancelNomination,
  startVote,
  closeVote,
  abortVote,
  changeVote,
  wishToSpeak: (game, action) => wishToSpeak(game, theModerator, action),
  startTimer,
  stopTimer,
  changeChatSettings,
};

/** Takes the random numbers from outside, so that a test can repeat a deal. */
export function applyModeratorAction(game: Game, action: ModeratorAction, random: Random): Game {
  const apply = appliers[action.type] as Apply<ModeratorAction>;
  return apply(game, action, random);
}
