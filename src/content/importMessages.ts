// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { ErrorCode } from "yaml";
import type { Language } from "../language";

export type Message = Record<Language, string>;
export type NameKind = "team" | "roleType" | "role" | "playerCount";

const kindNames: Record<NameKind, Message> = {
  team: { de: "Das Team", en: "The Team" },
  roleType: { de: "Der Rollentyp", en: "The Role Type" },
  role: { de: "Die Rolle", en: "The Role" },
  playerCount: { de: "Die Spielerzahl", en: "The number of players" },
};

export const importMessages = {
  tooLarge: (kilobytes: number): Message => ({
    de: `Die Datei ist zu groß. Erlaubt sind ${kilobytes} KB.`,
    en: `The file is too large. The limit is ${kilobytes} KB.`,
  }),
  unreadable: {
    de: "Der Browser konnte die Datei nicht lesen.",
    en: "The browser could not read the file.",
  },
  notUtf8: {
    de: "Die Datei ist nicht in UTF-8 gespeichert. Wähle im Texteditor beim Speichern die Kodierung UTF-8.",
    en: "The file is not saved as UTF-8. Choose the encoding UTF-8 when saving it in your text editor.",
  },
  empty: { de: "Die Datei ist leer.", en: "The file is empty." },
  moreErrors: {
    de: "Die Datei enthält noch mehr Fehler.",
    en: "The file contains even more errors.",
  },
  unsupportedVersion: (version: number, supported: number): Message => ({
    de: `Formatversion ${version} wird nicht unterstützt. Unterstützt wird ${supported}.`,
    en: `Format version ${version} is not supported. Supported is ${supported}.`,
  }),
  missingKey: (key: string): Message => ({
    de: `„${key}“ fehlt.`,
    en: `“${key}” is missing.`,
  }),
  missingValue: (key: string): Message => ({
    de: `Der Wert von „${key}“ fehlt.`,
    en: `The value of “${key}” is missing.`,
  }),
  emptyEntry: {
    de: "Dieser Eintrag der Liste ist leer.",
    en: "This entry of the list is empty.",
  },
  unknownKey: (key: string, possible: string[]): Message => ({
    de: `Unbekannter Schlüssel „${key}“. Hier möglich: ${possible.join(", ")}.`,
    en: `Unknown key “${key}”. Possible here: ${possible.join(", ")}.`,
  }),
  duplicateKey: (key: string, line: number): Message => ({
    de: `Der Schlüssel „${key}“ steht schon in Zeile ${line}.`,
    en: `The key “${key}” is already in line ${line}.`,
  }),
  keyIsNoWord: {
    de: "Ein Schlüssel muss ein einfaches Wort sein.",
    en: "A key has to be a plain word.",
  },
  duplicateName: (kind: NameKind, name: string, line: number): Message => ({
    de: `${kindNames[kind].de} „${name}“ ist schon in Zeile ${line} definiert.`,
    en: `${kindNames[kind].en} “${name}” is already defined in line ${line}.`,
  }),
  unknownName: (kind: NameKind, name: string): Message => ({
    de: `${kindNames[kind].de} „${name}“ ist in dieser Datei nicht definiert.`,
    en: `${kindNames[kind].en} “${name}” is not defined in this file.`,
  }),
  invalidId: (id: string): Message => ({
    de: `„${id}“ ist als id nicht möglich. Verwende nur Buchstaben, Ziffern, Binde- und Unterstriche.`,
    en: `“${id}” cannot be used as an id. Use only letters, digits, hyphens and underscores.`,
  }),
  reservedId: (id: string): Message => ({
    de: `„${id}“ ist als id nicht möglich, weil es im Programm eine eigene Bedeutung hat.`,
    en: `“${id}” cannot be used as an id, because it has a meaning of its own in the program.`,
  }),
  expectedText: {
    de: "Hier muss ein Text stehen. Setze Zahlen und Wörter wie true in Anführungszeichen.",
    en: "Expected a text. Put numbers and words such as true in quotation marks.",
  },
  emptyText: { de: "Dieser Text ist leer.", en: "This text is empty." },
  expectedNumber: (smallest: number): Message => ({
    de: `Hier muss eine ganze Zahl ab ${smallest} stehen.`,
    en: `Expected a whole number, ${smallest} or more.`,
  }),
  expectedOneOf: (values: readonly (string | number)[]): Message => ({
    de: `Möglich ist hier nur: ${values.join(", ")}.`,
    en: `Expected one of: ${values.join(", ")}.`,
  }),
  expectedKeys: {
    de: "Hier müssen mehrere Schlüssel mit Werten stehen, je einer pro Zeile.",
    en: "Expected several keys with values, one per line.",
  },
  expectedList: {
    de: "Hier muss eine Liste stehen, deren Einträge mit einem Bindestrich beginnen.",
    en: "Expected a list whose entries start with a hyphen.",
  },
  expectedOneToWake: {
    de: "Nenne entweder eine Rolle (role), einen Rollentyp (roleType) oder ein Team (team).",
    en: "Name either one role, one roleType or one team.",
  },
  describedRole: {
    de: "Diese Rolle bringt eigene Angaben mit. Eine Liste kann nur Rollen des Regelwerks nennen.",
    en: "This Role is described here. A list can only name Roles of the Rulebook.",
  },
  ownNightOrder: {
    de: "Die Nachtreihenfolge aus der Datei wird nicht verwendet, sondern die des Regelwerks.",
    en: "The Night Order in the file is not used; that of the Rulebook is.",
  },
  alias: {
    de: "Verweise mit * werden nicht unterstützt. Ein Text, der mit * beginnt, braucht Anführungszeichen.",
    en: "References with * are not supported. A text that starts with * needs quotation marks.",
  },
  anchor: {
    de: "Anker mit & werden nicht unterstützt. Ein Text, der mit & beginnt, braucht Anführungszeichen.",
    en: "Anchors with & are not supported. A text that starts with & needs quotation marks.",
  },
  tag: {
    de: "Angaben mit ! werden nicht unterstützt. Ein Text, der mit ! beginnt, braucht Anführungszeichen.",
    en: "Tags with ! are not supported. A text that starts with ! needs quotation marks.",
  },
};

const characterDoesNotFit: Message = {
  de: "Hier steht etwas, das nicht hierher gehört. Vielleicht fehlen Anführungszeichen um einen Text.",
  en: "Something here does not belong. Perhaps a text lacks quotation marks.",
};

const notValid: Message = {
  de: "Diese Stelle ist kein gültiges YAML.",
  en: "This is not valid YAML.",
};

const syntaxMessages: Partial<Record<ErrorCode, Message>> = {
  BLOCK_AS_IMPLICIT_KEY: {
    de: "Ein Text, der einen Doppelpunkt mit Leerzeichen enthält, braucht Anführungszeichen.",
    en: "A text that contains a colon followed by a space needs quotation marks around it.",
  },
  BAD_SCALAR_START: {
    de: "Ein Text, der mit einem Sonderzeichen beginnt, braucht Anführungszeichen.",
    en: "A text that starts with a special character needs quotation marks around it.",
  },
  TAB_AS_INDENT: {
    de: "Rücke mit Leerzeichen ein, nicht mit Tabulatoren.",
    en: "Indent with spaces, not with tabs.",
  },
  BAD_INDENT: {
    de: "Die Einrückung passt nicht zu den Zeilen darüber, oder eine Klammer ist nicht geschlossen.",
    en: "The indentation does not match the lines above, or a bracket is not closed.",
  },
  MISSING_CHAR: {
    de: "Hier oder weiter oben fehlt ein Zeichen, etwa ein Anführungszeichen, ein Doppelpunkt oder ein Komma.",
    en: "A character is missing here or further up, such as a quotation mark, a colon or a comma.",
  },
  MULTILINE_IMPLICIT_KEY: {
    de: "Nach einem Schlüssel fehlt der Doppelpunkt, oder ein Text ist nicht eingerückt.",
    en: "A colon is missing after a key, or a text is not indented.",
  },
  BAD_DQ_ESCAPE: {
    de: "In doppelten Anführungszeichen hat \\ eine besondere Bedeutung. Schreibe \\\\ oder nimm einfache.",
    en: "Within double quotation marks, \\ has a special meaning. Write \\\\ or use single ones.",
  },
  TAG_RESOLVE_FAILED: importMessages.tag,
  MULTIPLE_DOCS: {
    de: "Eine Datei darf nur ein Dokument enthalten. Entferne die Zeile mit ---.",
    en: "A file may contain only one document. Remove the line with ---.",
  },
  RESOURCE_EXHAUSTION: {
    de: "Die Datei ist zu tief verschachtelt.",
    en: "The file is nested too deeply.",
  },
  UNEXPECTED_TOKEN: characterDoesNotFit,
};

export function syntaxMessage(code: ErrorCode): Message {
  return syntaxMessages[code] ?? notValid;
}
