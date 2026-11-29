# NIKO Agentic Pro — audit Rave / MP4
Base workflow 4d022b6fb55c185d1dcff036fceb28f16613e329; frontend épinglé ff2a0a46b55a93363d62992e9fcb47afdbff0a08.
Preuve: https://github.com/Nikoju1977/Niko-Earth-Street/actions/runs/46213953290/job/141195569255
Les cinq suites spécialisées et le build réussissent. Le test WebM réussit avant le timeout MP4 H.264 (ligne 182 du script extrait, deux tentatives).
Hypothèse: support des codecs du Chromium distribué par Playwright; non confirmé. Documentation: https://playwright.dev/docs/browsers#media-codecs.
Correction candidate: canal Chrome officiel pour le test intégré, conservation des assertions WebM et H.264, diagnostics média et capture en cas d'échec. Pas d'assouplissement des assertions. PR: pas de build Pages ni de publication; validation intégrée et spécialisée. Le déploiement reste réservé à main.
Audit par ChatGPT selon les rôles Agentic Pro; aucune inférence Ollama exécutée. Aucun test de vrai téléphone ni de TikTok Live en production. L'interface applicative n'est pas modifiée par ce patch.

Follow-up 29 Nov: Chrome run 46215822295 failed earlier at simulated TikTok iframe Touch OK, before H.264. Replace the inline JavaScript handler in the mock with native GET form navigation and assert confirmation inside the iframe; use actual tap on touch viewport. Preserve failure screenshot. This tests UI interaction, not TikTok production support. MP4 remains unverified.
