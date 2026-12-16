# Describe Roles as data, with a manual Building Block as the way out

A Role Set describes each Role as data that combines built-in Building Blocks with parameters; it contains no code.
A Role has one or more Abilities, and each Ability combines a trigger, named conditions, a choice, an effect and a duration; only trigger and effect are required.
Because Tattlewood can read the description, it can derive prompts, night order, the reasons behind a Proposal and import errors from it.
Where no Building Block fits, a manual Building Block states when to act, a text for the Moderator and the Marker to place, and the Moderator carries out the rest by hand.

## Considered Options

- **Script code in a sandbox**: can express any mechanic, but Tattlewood could only run it, not read it, so every Role would have to supply its own prompts, reasons and handling of a Suppressed Ability.
- **Data without a manual Building Block**: would make a Role with a novel mechanic unplayable until Tattlewood supports it.

## Consequences

- Every Role is playable at once; a novel mechanic only comes with less automation until a Building Block for it exists.
- The vocabulary need not cover every special case, which keeps it from growing into a programming language.
- Conditions are a fixed list of named checks that must all hold; there are no free-form expressions.
