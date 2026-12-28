/**
 * How long a chat's panel waits after its chat changes before reading what it shows again: a chat
 * catching up sends many updates at once, and the panel reads once they settle, not for each.
 */
export const SETTLE_MS = 400;
