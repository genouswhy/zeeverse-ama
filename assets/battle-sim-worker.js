/* Dedicated Web Worker for Zeeverse Battle Simulator (batch chunks + async single-match replay).
 * Loads versioned search core, AI, and engine via URL query params passed from battle-sim-ui.js.
 */
"use strict";

(function () {
  const params = new URLSearchParams(self.location.search);
  const ver = (k) => {
    const v = params.get(k);
    return v ? "?v=" + encodeURIComponent(v) : "";
  };
  importScripts(
    "./battle-sim-search.js" + ver("search"),
    "./battle-sim-ai.js" + ver("ai"),
    "./battle-sim-engine.js" + ver("engine")
  );

  let cachedData = null;

  self.onmessage = function (ev) {
    const msg = ev.data;
    if (!msg || typeof msg !== "object") return;
    try {
      if (msg.type === "init") {
        cachedData = {
          zees: msg.zees,
          sim: msg.sim,
          elements: msg.elements,
        };
        self.postMessage({ type: "ready" });
        return;
      }

      if (!cachedData) {
        throw new Error("Worker not initialized with static battle data");
      }

      if (msg.type === "runChunk") {
        const { runId, cfg, indices, baseSeed } = msg;
        const Engine = self.ZeeBattleEngine;
        const results = [];
        for (let i = 0; i < indices.length; i++) {
          const matchIdx = indices[i];
          const mSeed = baseSeed + (matchIdx - 1);
          const res = Engine.simulateMatch(cfg, cachedData.zees, cachedData.sim, cachedData.elements, {
            seed: mSeed,
            recordLog: false,
          });
          results.push({ index: matchIdx, res });
          self.postMessage({ type: "progress", runId, delta: 1 });
        }
        self.postMessage({ type: "chunkDone", runId, results });
        return;
      }

      if (msg.type === "replay") {
        const { runId, matchIndex, seed, cfg } = msg;
        const Engine = self.ZeeBattleEngine;
        const replay = Engine.simulateMatch(cfg, cachedData.zees, cachedData.sim, cachedData.elements, {
          seed,
          recordLog: true,
        });
        self.postMessage({ type: "replayDone", runId, matchIndex, replay });
        return;
      }
    } catch (err) {
      self.postMessage({
        type: "error",
        runId: msg.runId,
        error: err && err.message ? err.message : String(err),
      });
    }
  };
})();
