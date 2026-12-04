// Doel: the rule that sets the doel of an oefening from the last time a sporter did it, and the
// ladder of niveaus. Pure functions, no screen or browser code.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SamenFit = Object.assign(root.SamenFit || {}, api);
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // How much a doel moves: one herhaling, or five seconds. It never goes under one step.
  const stapVan = (oefening) => (oefening.soort === 'seconden' ? 5 : 1);

  // The doel and niveau to start with the first time.
  function beginDoel(oefening, niveau = 0) {
    return { niveau, doel: oefening.niveaus[niveau].startDoel };
  }

  // How many sets were under the doel.
  const gemist = (sets, doel) => sets.filter((s) => s < doel).length;

  // The doel and niveau for the next time, from the last time: `vorige` is { niveau, doel, sets }
  // (null when she never did it).
  //  - every set at or above the doel: one step higher;
  //  - half of the sets or more under it: one step lower;
  //  - otherwise the same; never under one step.
  // When the new doel reaches the niveau's `omhoogBij` and there is a harder niveau, the next
  // niveau starts at its own startDoel (`nieuwNiveau` is true then).
  function volgendeDoel(oefening, vorige) {
    if (!vorige) return { ...beginDoel(oefening), nieuwNiveau: false };
    const stap = stapVan(oefening);
    const { niveau, sets } = vorige;
    let doel = vorige.doel;
    if (sets.length > 0) {
      const mis = gemist(sets, vorige.doel);
      if (mis === 0) doel += stap;
      else if (mis * 2 >= sets.length) doel -= stap;
    }
    doel = Math.max(stap, doel);
    const huidig = oefening.niveaus[niveau];
    const volgend = oefening.niveaus[niveau + 1];
    if (huidig.omhoogBij && volgend && doel >= huidig.omhoogBij) {
      return { niveau: niveau + 1, doel: volgend.startDoel, nieuwNiveau: true };
    }
    return { niveau, doel, nieuwNiveau: false };
  }

  return { stapVan, beginDoel, volgendeDoel };
});
