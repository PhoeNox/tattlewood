# Describe Rollen as data, with a manual Baustein as the way out

A Rollen-Set describes each Rolle as data that combines built-in Bausteine with parameters; it contains no code.
Because Tattlewood can read the description, it can derive prompts, night order, the reasons behind a Vorschlag and import errors from it.
Where no Baustein fits, a manual Baustein states when to act, a text for the Spielleitung and the Marker to place, and the Spielleitung carries out the rest by hand.

## Considered Options

- **Script code in a sandbox**: can express any mechanic, but Tattlewood could only run it, not read it, so every Rolle would have to supply its own prompts, reasons and handling of a suppressed ability.
- **Data without a manual Baustein**: would make a Rolle with a novel mechanic unplayable until Tattlewood supports it.

## Consequences

- Every Rolle is playable at once; a novel mechanic only comes with less automation until a Baustein for it exists.
- The vocabulary need not cover every special case, which keeps it from growing into a programming language.
