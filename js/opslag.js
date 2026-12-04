// Opslag: loads and saves the whole logboek (the sporters and all their trainingen).
// Passed into the samenfit module from outside, so it can later be swapped
// (local storage, Firebase) without changing the rules.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SamenFit = Object.assign(root.SamenFit || {}, api);
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // In-memory opslag: used by tests, and as a fallback when the browser blocks local storage.
  function maakGeheugenOpslag() {
    let data = null;
    const kopieen = {};
    return {
      // A copy of an old record, kept aside before an update changes it. Returns whether it is kept.
      bewaarReservekopie(naam, oud) {
        if (!(naam in kopieen)) kopieen[naam] = JSON.stringify(oud);
        return true;
      },
      laadReservekopie(naam) {
        return naam in kopieen ? JSON.parse(kopieen[naam]) : null;
      },
      laad() {
        return data === null ? null : JSON.parse(JSON.stringify(data));
      },
      bewaar(nieuw) {
        data = JSON.parse(JSON.stringify(nieuw));
      },
    };
  }

  const STANDAARD_NAAM = 'samen-fit';
  const TESTVERSIE = /^\/[a-z0-9-]+\/test\//;

  // The name everything is saved under. Online the real app (/samen-fit/) and the test version
  // (/samen-fit/test/) share one site, and the browser would otherwise let them share storage. The
  // real app's name never changes, so nothing is lost.
  function opslagNaamVoor({ protocol, pathname }) {
    if (!protocol.startsWith('http')) return STANDAARD_NAAM;
    return TESTVERSIE.test(pathname) ? STANDAARD_NAAM + '-test' : STANDAARD_NAAM;
  }

  // Local-storage opslag: keeps everything in this browser on this device, under `naam`.
  // - A record that can't be read is moved aside to a backup key, so it is never overwritten.
  // - If the browser blocks or fills local storage (strict privacy settings, private mode),
  //   the game keeps working for this session with an in-memory opslag.
  function maakLocalStorageOpslag(naam = STANDAARD_NAAM) {
    const SLEUTEL = naam;
    const reserveSleutel = (reserve) => SLEUTEL + '-' + reserve;
    // Ask the browser to keep this site's storage even when the device runs low on space.
    // The browser may say no or not support it; the game works the same either way.
    if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.persist) {
      navigator.storage.persist().catch(() => {});
    }
    const reserve = maakGeheugenOpslag();
    let werkt = true;
    return {
      // Kept under its own key, and never overwritten: the first copy is the one to go back to.
      // Returns false when it couldn't be written (storage blocked or full).
      bewaarReservekopie(naam, oud) {
        reserve.bewaarReservekopie(naam, oud);
        if (!werkt) return false;
        try {
          if (localStorage.getItem(reserveSleutel(naam)) === null) {
            localStorage.setItem(reserveSleutel(naam), JSON.stringify(oud));
          }
          return true;
        } catch (e) {
          return false;
        }
      },
      laadReservekopie(naam) {
        try {
          const tekst = localStorage.getItem(reserveSleutel(naam));
          return tekst === null ? reserve.laadReservekopie(naam) : JSON.parse(tekst);
        } catch (e) {
          return reserve.laadReservekopie(naam);
        }
      },
      laad() {
        try {
          const tekst = localStorage.getItem(SLEUTEL);
          if (tekst === null) return null;
          try {
            return JSON.parse(tekst);
          } catch (e) {
            localStorage.setItem(SLEUTEL + '-kapot-' + Date.now(), tekst);
            localStorage.removeItem(SLEUTEL);
            return null;
          }
        } catch (e) {
          werkt = false;
          return reserve.laad();
        }
      },
      bewaar(data) {
        reserve.bewaar(data);
        if (!werkt) return;
        try {
          localStorage.setItem(SLEUTEL, JSON.stringify(data));
        } catch (e) {
          werkt = false;
        }
      },
    };
  }

  return { maakGeheugenOpslag, maakLocalStorageOpslag, opslagNaamVoor };
});
