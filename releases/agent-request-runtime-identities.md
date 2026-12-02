# Request overlay runtime identity fix

Agent Writer 2.0.3, Generator 2.0.4 and Updater 2.0.3 supersede the first
request-overlay releases, which reused managed Agent and Command names and
could not be deployed over existing installations.

Version every changed Agent and Command identity and all internal references.
Preserve request contracts, ordered permissions semantics, and unchanged Tools.
