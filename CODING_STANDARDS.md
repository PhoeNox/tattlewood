# Coding standards

Rules for writing and reviewing changes that neither the code at hand nor a check tells.

## Styles

- To override what `src/ui/base.css` says about a state, type or class of an element, a component's selector has to outweigh the one there, since `base.css` comes after all component styles and so wins a tie.
  A class or an attribute beside the element does that against `button:hover`, but not against `button.choice[aria-pressed="true"]` or `button.wooden-tag:hover`.
- Yellow (`--due`) marks only what is to be done now.
- A Team colour is a ground or an edge, never the colour of a text.
  It stands out from the wood of a disc, but hardly from panels and the ground.
- What is dark and lies directly on the clearing has a light edge, as dead discs have with `--fallen-edge`.
  Its fill alone vanishes into the ground.
- Soft text (`--soft`) that can lie over the leaves at the window edges stands on a plate, such as one of `--panel`.
  By day a light leaf leaves it a contrast of 3.9:1, too little to read it well.

## The table

- Look at a change of layout or styles in a real browser, at 1280x720, the smallest supported window, with few and many Seats.
  The tests lay nothing out, and no check looks at the page.
  `npm run scene` takes a picture of such a page, as the [README](README.md) describes.
- Put a `filter` or `opacity` of a Seat on its parts, never on an element around several of them.
  The parts stand each on their own on the table, and such an element would layer them as one and, with a `filter`, become the box they are placed in.
- A sign at a Seat takes no clicks, so what it has to explain goes into the title of the picture.
  A title of its own would never show.

## Focus

- A button that opens a dialog or a menu at a Seat calls `focusClicked` when clicked.
  The tests do not show a missing call.
- No container of the Seats has a `tabindex` for good.
  Safari focuses the nearest focusable ancestor of a clicked button, so the container would take the focus at each click.

## What lies over the page

A new dialog, menu, sheet or panel:

- closes when someone new can hear this person (`onNewcomer`), because it would hide who is listening.
- carries `holdingShortcuts` if it is no `<dialog>`, so that no key acts beneath it.
  The table menu and the large overlay of a Private Talk leave it out, because keys act beside them.
- keeps outside itself a text that is typed and not yet added, because it can be closed while someone types.
- that Escape closes does so through `closingOnEscape`, so that one Escape closes one thing, the one opened last.

A dialog of a Player is also closed by `closeDialogs` and gets `footer={handInDialog}`.
Without the first it comes back by itself with a later game, without the second it hides the hand button during a Vote.

A field in what lies over the page that commits on `change` also commits when it is taken away, as in `SeatVotes.svelte`.
Otherwise what was typed is lost when it is removed before it loses the focus.

## Drawers and the middle

- A closed drawer or table menu is only hidden, so whatever counts only while it is seen is told whether it is, as the Chats are by `isHidden`.
  Its content stays mounted and goes on running.
- What must stay open when its drawer closes is shown through `pageSheets()`.
  Inside the drawer it would be hidden with it.
- Drawers are opened and closed by `open`, `toggle` and `close` of `OpenDrawers`, never by assigning `left` or `right`.
  The Night Order that opens at nightfall goes by what was asked for, which an assignment does not record.
- `NextStep` stands at one place in `ModeratorCentre.svelte`, outside the branches that change with the game.
  A new instance would lose its pause against a double click and the focus it holds.

## Stored data

- What a browser has stored is still read after an update, as `withShortNotes` does for old notes.
  An update can reach a page in the middle of a game, which must lose nothing.

## References

- Code, comments and commit messages name no tickets and no local working files.
  Neither is part of the repository, so no reader can follow the reference.

## Decided, not faults

- While the overlay of a Private Talk is large, the table beneath it is inert, also for a Player who wants to note something.
  Making the overlay small gives the table back.
- The Snapshot sheet is not modal and stays open at a click beside it.
  A Talk Request has to stay answerable while the sheet lies there.
- A Seat handed over between a Nomination and the close of its Vote is recorded under the new Player's name, as nominator, nominee or voter.
  An open Nomination names whoever sits at its Seats, and closing it keeps those names.
- No setting turns the single-key shortcuts off or remaps them, although WCAG 2.1.4 asks for that.
  It is left out for now.
