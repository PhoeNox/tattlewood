// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

/**
 * For the click of the whole page, in the capture phase: the clicked button gets the focus, which
 * not every browser gives it, and what it opens returns it there.
 */
export function focusingClickedButtons({ target }: MouseEvent): void {
  const button = target instanceof Element ? target.closest("button") : null;
  // only once the click reaches the button, so that one dropped on its way there moves nothing
  button?.addEventListener("click", focusClickedButton, { capture: true, once: true });
}

/**
 * Whether a click gives its button the focus. One with a pointer does, whose `detail` is above 0,
 * and so does a user's press without one, as assistive technology makes it. Only while a field of
 * the same form has the focus it stays there, because Enter in it presses the button as well. A
 * click by code, as the shortcuts make it, never moves it.
 */
export function movesFocus(
  { detail, isTrusted }: Pick<MouseEvent, "detail" | "isTrusted">,
  { form }: HTMLButtonElement,
): boolean {
  return detail > 0 || (isTrusted && !isInForm(document.activeElement, form));
}

function isInForm(element: Element | null, form: HTMLFormElement | null): boolean {
  return form !== null && element !== null && "form" in element && element.form === form;
}

function focusClickedButton(click: MouseEvent): void {
  const button = click.currentTarget as HTMLButtonElement;
  const ignoresClicks = button.getAttribute("aria-disabled") === "true";
  if (movesFocus(click, button) && !ignoresClicks) button.focus();
}
