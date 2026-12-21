// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { describe, expect, test, vi } from "vitest";
import { LONGEST_TEXT } from "./chunks";
import { fakeConnections } from "./fakeConnection.fixtures";
import { answerPeerConnection, GATHERING_LIMIT_MS, offerPeerConnection } from "./peerConnection";
import { ConnectionFailed, type PeerLink } from "./room";

async function connectPair() {
  const connections = fakeConnections();
  const offering = await offerPeerConnection(connections.create);
  const answering = await answerPeerConnection(offering.offer, connections.create);
  await offering.accept(answering.answer);
  const links = { offering: await offering.opened, answering: await answering.opened };
  const [offeringConnection, answeringConnection] = connections.all;
  return { links, offeringConnection, answeringConnection };
}

function receivedBy(link: PeerLink): string[] {
  const received: string[] = [];
  link.onMessage((text) => received.push(text));
  return received;
}

function delivered(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

describe("connecting", () => {
  test("offer and answer wait until all addresses are gathered", async () => {
    const connections = fakeConnections();
    const { offer } = await offerPeerConnection(connections.create);
    const { answer } = await answerPeerConnection(offer, connections.create);
    expect([offer, answer]).toEqual(connections.all.map((connection) => connection.sdp));
  });

  test("addresses that take too long to gather are left out", async () => {
    vi.useFakeTimers();
    const connections = fakeConnections({ gathersForever: true });
    const offering = offerPeerConnection(connections.create);
    await vi.advanceTimersByTimeAsync(GATHERING_LIMIT_MS);
    vi.useRealTimers();
    await expect(offering).resolves.toMatchObject({
      offer: `${connections.all[0].sdp}, still gathering`,
    });
  });

  test("a browser without WebRTC or that refuses the TURN relay fails to connect", async () => {
    const refuse = () => {
      throw new ReferenceError("RTCPeerConnection is not defined");
    };
    await expect(answerPeerConnection("offer", refuse)).rejects.toBeInstanceOf(ConnectionFailed);
    await expect(offerPeerConnection(refuse)).rejects.toBeInstanceOf(ConnectionFailed);
  });

  test.each(["agreeing on more", "making the offer"])(
    "an offer that fails while %s fails to connect and closes the connection",
    async (step) => {
      const connections = fakeConnections();
      const refusal = new DOMException("Not possible now", "InvalidStateError");
      const create = () => {
        const connection = connections.create();
        if (step === "making the offer") {
          vi.spyOn(connection, "setLocalDescription").mockRejectedValue(refusal);
        }
        return connection;
      };
      const negotiate = () => {
        if (step === "agreeing on more") throw refusal;
      };

      const offering = offerPeerConnection(create, undefined, { negotiate });

      await expect(offering).rejects.toBeInstanceOf(ConnectionFailed);
      expect(connections.all[0].connectionState).toBe("closed");
    },
  );

  test("the links carry text in both directions", async () => {
    const { links } = await connectPair();
    const atOffering = receivedBy(links.offering);
    const atAnswering = receivedBy(links.answering);

    links.offering.send("ping");
    links.answering.send("pong");
    await delivered();

    expect(atAnswering).toEqual(["ping"]);
    expect(atOffering).toEqual(["pong"]);
  });

  test("an answer that arrives again changes nothing", async () => {
    const connections = fakeConnections();
    const offering = await offerPeerConnection(connections.create);
    const answering = await answerPeerConnection(offering.offer, connections.create);
    await offering.accept(answering.answer);
    await offering.accept(answering.answer);
    await expect(offering.opened).resolves.toBeDefined();
    expect(connections.all[0].connectionState).not.toBe("closed");
  });

  test("an unusable answer or offer ends the attempt", async () => {
    const connections = fakeConnections();
    const offering = await offerPeerConnection(connections.create);
    await offering.accept("garbage");
    await expect(offering.opened).rejects.toBeInstanceOf(ConnectionFailed);

    const answering = answerPeerConnection("garbage", connections.create);
    await expect(answering).rejects.toBeInstanceOf(ConnectionFailed);
    expect(connections.all.map((connection) => connection.connectionState)).toEqual([
      "closed",
      "closed",
    ]);
  });

  test("a failed or abandoned attempt rejects and closes the connection", async () => {
    const connections = fakeConnections();
    const failing = await offerPeerConnection(connections.create);
    const abandoned = await offerPeerConnection(connections.create);

    connections.all[0].fail();
    abandoned.close();

    await expect(failing.opened).rejects.toBeInstanceOf(ConnectionFailed);
    await expect(abandoned.opened).rejects.toBeInstanceOf(ConnectionFailed);
    expect(connections.all.map((connection) => connection.connectionState)).toEqual([
      "closed",
      "closed",
    ]);
  });
});

describe("an open link", () => {
  test("keeps text that arrives before a listener is set, in order", async () => {
    const { links } = await connectPair();
    links.offering.send("first");
    links.offering.send("second");
    await delivered();

    const received = receivedBy(links.answering);
    links.offering.send("third");
    await delivered();

    expect(received).toEqual(["first", "second", "third"]);
  });

  test("carries a text larger than one message of the channel whole, between two others", async () => {
    const { links } = await connectPair();
    const received = receivedBy(links.answering);
    const large = `x${"🌊".repeat(200_000)}`;

    ["before", large, "after"].forEach((text) => links.offering.send(text));
    await delivered();

    expect(received).toEqual(["before", large, "after"]);
  });

  test("closes instead of throwing when the channel takes nothing more", async () => {
    const { links, offeringConnection } = await connectPair();
    vi.spyOn(offeringConnection.channel, "send").mockImplementation(() => {
      throw new DOMException("The send queue is full", "OperationError");
    });

    links.offering.send("one too many");

    await expect(links.offering.closed).resolves.toBeUndefined();
  });

  test("closes when the other side sends a text without end", async () => {
    const { links, offeringConnection } = await connectPair();
    const received = receivedBy(links.answering);
    const endless = `+${"x".repeat(200_000)}`;

    for (let sent = 0; sent <= LONGEST_TEXT; sent += 200_000) {
      offeringConnection.channel.send(endless);
    }

    await expect(links.answering.closed).resolves.toBeUndefined();
    expect(received).toEqual([]);
  });

  test("ignores binary messages", async () => {
    const { links, offeringConnection } = await connectPair();
    const received = receivedBy(links.answering);
    offeringConnection.channel.send(new ArrayBuffer(4));
    await delivered();
    expect(received).toEqual([]);
  });

  test.each(["offering", "answering"] as const)(
    "closed by the %s side is closed on both",
    async (closingSide) => {
      const { links } = await connectPair();
      links[closingSide].close();
      await expect(links.offering.closed).resolves.toBeUndefined();
      await expect(links.answering.closed).resolves.toBeUndefined();
    },
  );

  test("is closed when its connection fails", async () => {
    const { links, answeringConnection } = await connectPair();
    answeringConnection.fail();
    await expect(links.answering.closed).resolves.toBeUndefined();
  });

  test("drops text sent after it was closed", async () => {
    const { links } = await connectPair();
    const received = receivedBy(links.answering);
    links.offering.close();
    links.offering.send("late");
    await delivered();
    expect(received).toEqual([]);
  });
});
