// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { noGameFacts, type GameFacts } from "../media/gameFacts";
import type { MeshTalk, OpenMediaMesh, OtherMedia } from "../media/mesh";
import { personOf } from "../media/presence";
import { writable, type Readable } from "../shared/readable";
import { theModerator } from "../table/person";
import { nothingOfTalks, type TalksView } from "../talk/talksView";

/**
 * Knows where this page is, at the table or in a Private Talk, by day or by night, and tells the
 * mesh. The news of it comes in several ways, none of which waits for another one, so it may
 * arrive in any order.
 */
export interface PagePlace {
  /** What this page was told of the Private Talks, or nothing of them once they are over. */
  readonly talks: Readable<TalksView>;
  /**
   * Whether it is night counts anew with every call, whatever the Moderator's direct status has
   * said since the call before.
   */
  readonly followGame: (facts: GameFacts) => void;
  readonly followTalks: (view: TalksView) => void;
}

export function openPagePlace(
  mesh: Pick<OpenMediaMesh, "own" | "others" | "followPlace">,
): PagePlace {
  /** As the game connection told it last. */
  let game = noGameFacts;
  let toldTalks = nothingOfTalks;
  /** As the Moderator's direct status says, while there is one. */
  let hiddenDirectly: boolean | undefined;
  /** By the latest news, whichever way it came. */
  let camerasHidden = game.camerasHidden;
  let shownTalks = toldTalks;
  const talks = writable(shownTalks);

  function followGame(facts: GameFacts) {
    game = facts;
    followNight(facts.camerasHidden);
    update();
  }

  /**
   * Only a change is news of day or night: what is merely told again may be from before the change
   * that the direct status has told of. Hiding the Cameras for it would tell the table that this
   * page is told something about talks.
   */
  function followTalks(view: TalksView) {
    const { camerasHidden: told = game.camerasHidden } = view;
    if (told !== game.camerasHidden) {
      game = { ...game, camerasHidden: told };
      followNight(told);
    }
    toldTalks = view;
    update();
  }

  /** Counts although the game connection may be down or late. Only the Moderator may tell it. */
  function followDirectStatus(others: readonly OtherMedia[]) {
    const moderator = others.find(({ presence }) => personOf(presence) === theModerator);
    const told = moderator?.status?.camerasHidden;
    if (told === hiddenDirectly) return;
    hiddenDirectly = told;
    if (told !== undefined) followNight(told);
    update();
  }

  /**
   * A change ends the own talk until the page is told of one again, whatever counts later, unless
   * that talk already belongs to what holds now.
   */
  function followNight(hidden: boolean) {
    const { ownTalk, camerasHidden: told } = shownTalks;
    const isOver = ownTalk !== undefined && told !== hidden;
    if (hidden !== camerasHidden && isOver) toldTalks = nothingOfTalks;
    camerasHidden = hidden;
  }

  /**
   * Nightfall and morning end every Private Talk. Without a direct status nothing can be ahead of
   * what is told of the talks, and nothing would correct a status that came too late.
   */
  function areTalksOver() {
    const { camerasHidden: told = camerasHidden } = toldTalks;
    return hiddenDirectly !== undefined && told !== camerasHidden;
  }

  function update() {
    const next = areTalksOver() ? nothingOfTalks : toldTalks;
    if (next !== shownTalks) {
      shownTalks = next;
      talks.set(shownTalks);
    }
    const talk = meshTalkOf(shownTalks);
    mesh.followPlace({ ...game, camerasHidden, talk });
  }

  /** A page that a later one of its Seat has replaced is told nothing more of the talks. */
  function followTakingPart(takesPart: boolean) {
    if (!takesPart && toldTalks !== nothingOfTalks) followTalks(nothingOfTalks);
  }

  mesh.others.subscribe(followDirectStatus);
  mesh.own.subscribe(({ takesPart }) => followTakingPart(takesPart));

  return { talks, followGame, followTalks };
}

/** Whom the mesh reaches in the own talk; nothing for a page at the table. */
function meshTalkOf({ ownTalk }: TalksView): MeshTalk | undefined {
  if (ownTalk === undefined) return undefined;
  const { people, separatedFrom } = ownTalk;
  const reached = new Set(people.filter((person) => !separatedFrom.includes(person)));
  return { size: people.length, reached };
}
