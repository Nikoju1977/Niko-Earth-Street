# NIKO Connected World — next milestone

Product direction: meet actual consenting NIKO users, not identify surrounding phones or vehicles. Existing Street Life NPC traffic is optional and disabled by default; never label simulated agents as real people.

## First usable release
- Preserve virtual exploration, car and pedestrian controls. Add a separate, explicitly enabled connected mode for adult consenting users. No geolocation request before an action explaining sharing.
- Private invite-only rooms first; authenticated pseudonyms and revocable invites. Virtual avatars can share game positions. Physical presence discovery is separate from virtual positions and uses coarse local cells, not a public exact-coordinate feed. Presence expires quickly (e.g. 60 seconds); leave, hide, block or report at any time. No persistent location history, device fingerprinting, Bluetooth scans or license-plate collection. Server-side authorization, rate limiting, input bounds, short TTL and abuse controls required before launch. Exact coordinates not exposed to strangers. Private shared meeting places only after mutual consent. Privacy notice and data deletion controls before public release; legal review before launch.
- Road safety: vehicle display game and social interaction only while parked or as passenger on separate phone; no chat, game controls or discovery prompts for a driver in motion. Android Auto/Automotive parked apps require native packaging and eligibility. Apple CarPlay subject to supported categories and approval; no claim that a PWA can automatically access car systems.
- Transport: HTTPS API with shared persistent presence store; evaluate available free-tier capacity and quotas before provisioning. GitHub Pages serves frontend only. Keep secrets server-side. No new paid service authorized. Test two distinct browsers, session isolation, consent revocation, TTL, rate limits and authorization; test mobile/vehicle restrictions separately.

Status: design specification only. No real-player network, identity system, location transmission or car integration implemented. Existing public Cinema release remains unchanged until tested release.
