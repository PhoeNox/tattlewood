// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

/** Speaks the DevTools Protocol over the pipes of a browser, each message ended by a zero byte. */
export function connectDevTools(commands, answers) {
  const waiting = new Map();
  let lastId = 0;
  let closedBecause;
  let unread = "";

  function send(method, params, sessionId) {
    if (closedBecause !== undefined) throw closedBecause;
    const id = ++lastId;
    const message = JSON.stringify({ id, method, params, sessionId });
    commands.write(`${message}\0`);
    return new Promise((resolve, reject) => waiting.set(id, { resolve, reject }));
  }

  function settleCall(message) {
    const { id, result, error } = JSON.parse(message);
    const call = waiting.get(id);
    waiting.delete(id);
    if (error === undefined) {
      call?.resolve(result);
    } else {
      const refusal = new Error(error.message);
      call?.reject(refusal);
    }
  }

  answers.setEncoding("utf8").on("data", (chunk) => {
    const messages = (unread + chunk).split("\0");
    unread = messages.pop();
    messages.forEach(settleCall);
  });
  // A browser that has stopped is told of by close().
  commands.on("error", () => {});

  async function openTab(url) {
    // Beside others in a window, only the one in front would be drawn.
    const target = { url: "about:blank", newWindow: true };
    const { targetId } = await send("Target.createTarget", target);
    const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
    const { errorText } = await send("Page.navigate", { url }, sessionId);
    if (errorText !== undefined) throw new Error(`${url}: ${errorText}`);

    return {
      async resize({ width, height }) {
        const metrics = { width, height, deviceScaleFactor: 0, mobile: false };
        await send("Emulation.setDeviceMetricsOverride", metrics, sessionId);
      },
      async evaluate(expression) {
        const params = { expression, awaitPromise: true, returnByValue: true };
        const { result, exceptionDetails } = await send("Runtime.evaluate", params, sessionId);
        if (exceptionDetails !== undefined) {
          throw new Error(exceptionDetails.exception.description);
        }
        return result.value;
      },
    };
  }

  return {
    openTab,
    /** Refuses the calls that still wait for an answer, and all that are yet to come. */
    close(reason) {
      closedBecause = reason;
      waiting.forEach(({ reject }) => reject(reason));
    },
  };
}
