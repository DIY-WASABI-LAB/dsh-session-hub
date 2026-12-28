/**
 * Model-context retention for messages received through Session Hub.
 *
 * Session Hub delivers peer messages through the ordinary user-message path.
 * The durable Session log is append-only, so this module never edits the
 * original records. It replaces older peer messages on the model-visible
 * surface with empty developer nodes, which the Session projects to no
 * model message. That removes the text from future requests and from every
 * later compaction input without generating a summary.
 */
import { randomUUID } from 'node:crypto';

export const PEER_MESSAGE_SOURCE_KIND = 'session-hub';

/** Whether a message is an agent-to-agent message received through Session Hub. */
export function isReceivedPeerMessage(message) {
  return message?.role === 'user' && message?.source?.kind === PEER_MESSAGE_SOURCE_KIND;
}

/**
 * List the received peer messages currently visible to the model, in surface
 * order. A malformed or unavailable Session is treated as having none.
 */
export function receivedPeerMessagesOnSurface(session) {
  const nodes = session?.surface?.nodes;
  if (!Array.isArray(nodes) || typeof session.eventAt !== 'function') return [];
  const messages = [];
  for (const seq of nodes) {
    let event;
    try {
      event = session.eventAt(seq);
    } catch {
      continue;
    }
    if (event?.type === 'user/message' && isReceivedPeerMessage(event.data)) {
      messages.push({ seq, event });
    }
  }
  return messages;
}

/**
 * Replace all but the newest `keep` received peer messages on the Session's
 * model-visible surface. The replacement is an empty developer node carrying
 * a distinctive source; an empty developer message projects to no model
 * message, so the shadowed text is not sent and cannot enter a later summary.
 *
 * @param {object} session
 * @param {number} keep
 * @param {{turn?: number, step?: number}} [placement] current turn/step, when known
 * @returns {number} how many messages were removed from the visible surface
 */
export function pruneReceivedPeerMessages(session, keep, placement = {}) {
  if (!Number.isInteger(keep) || keep < 0) {
    throw new TypeError('Session Hub peer message limit must be a non-negative integer.');
  }
  const messages = receivedPeerMessagesOnSurface(session);
  if (messages.length <= keep) return 0;

  const turn = Number.isSafeInteger(placement?.turn) && placement.turn >= 0 ? placement.turn : 0;
  const step = Number.isSafeInteger(placement?.step) && placement.step >= 0 ? placement.step : 0;
  const remove = messages.slice(0, messages.length - keep);
  let removed = 0;
  for (const { seq } of remove) {
    session.append('developer/message', {
      turn,
      step,
      message: {
        id: randomUUID(),
        role: 'developer',
        content: [],
        // Developer messages in the loop use this source for tool-schema
        // updates. An empty one is an accepted no-op that projects to nothing.
        source: { kind: 'tool-registry' },
      },
    }, {
      surfaceOp: { op: 'replace', startSeq: seq, endSeq: seq },
      sourceEventSeqs: [seq],
    });
    removed += 1;
  }
  return removed;
}
