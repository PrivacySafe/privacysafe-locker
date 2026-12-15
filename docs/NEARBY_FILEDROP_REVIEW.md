# FileDrop reference review

Reviewed supplied FileDrop archive commit 257b00a842c5a0b6579dee06780f0ca47e8ee0ca.
No third-party source was incorporated. Useful patterns in web/src/stores/Transfer.ts:
file slicing, data-channel flow control, negotiated message size, state machine,
progress/speed, cancellation and object URL cleanup. Avoid its receiver-side
unbounded buffering and >= expected-size completion; require exact size and
receiver integrity acknowledgment. Do not copy default external STUN, optional
TURN, IP-based discovery, public device names, default optional signaling crypto,
Math.random connection secret, or automatic download. See ws/src/ClientManager.ts,
ws/src/WSClient.ts, ws/src/utils/rtcConfiguration.ts, web/src/stores/Connection.ts,
web/src/stores/SettingsStore.ts and web/src/utils/string.ts.

Proposed next Nearby beta: explicit optical exchange of complete WebRTC offer and
answer (including ICE candidates), authenticated pairing and both peer approvals,
no external STUN/TURN or server signaling, no automatic relay. Stream bounded
chunks and enforce exact size, digest and completion acknowledgment. Browser host
candidates may still use routed networks; test with WAN disabled and different
browsers. The queue and bounded transfer protocol are now implemented independently in Locker; optical signaling remains proposed. Retain existing
four-word optical Camera Codes and existing access/admin workflows.

## Implementation update

The original Locker queue and QR-only pairing are now implemented in `client/js/local-transfer.js`. The signaling server has been removed. This review describes the earlier comparison, not the current transport. See `LOCAL_TRANSFER.md` for the current implementation and limitations.
