(() => {
  // <define:PORTALS>
  var define_PORTALS_default = [{ id: "inn", site: "phandalin", edition: "phandalin-1", floor: "ground", x: 476.09424589928625, y: 305.75945091717375, bearing: 210.00000000000003, units: "ft", scale: "reference", visibility: "arrival", to: "stonehill", target: "door", targetEdition: "stonehill-1", reverse: "both" }, { id: "door", site: "stonehill", edition: "stonehill-1", floor: "ground", x: 2.5, y: 22.5, bearing: 90, units: "ft", scale: "proposal", visibility: "arrival", to: "phandalin", target: "inn", targetEdition: "phandalin-1", reverse: "both" }];

  // <define:STEPS>
  var define_STEPS_default = [470.01779781669126, 316.28416772578277];

  // engine/settlements/passage.mjs
  var id = (s) => typeof s === "string" && /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,95}$/.test(s);
  function requireValue(ok) {
    if (!ok) throw Error("Invalid or stale passage. Keep the current visit.");
  }
  function endpoint(p, other) {
    requireValue(p && other && [p.site, p.id, p.edition, p.floor].every(id) && p.reverse === "both" && p.visibility === "arrival" && p.site !== other.site && p.target === other.id && p.to === other.site && p.targetEdition === other.edition && [p.x, p.y, p.bearing].every(Number.isFinite) && p.bearing >= 0 && p.bearing < 360 && ["ft", "m"].includes(p.units) && ["reference", "proposal", "measured"].includes(p.scale));
    const { site, id: anchor, edition, floor, x, y, bearing, units, scale } = p;
    return Object.freeze({ site, id: anchor, edition, floor, x, y, bearing, units, scale });
  }
  function readPassage(a, b) {
    return Object.freeze([endpoint(a, b), endpoint(b, a)]);
  }
  function passageTicket(pair2, { from, party: party2, nonce, sourceRevision, targetRevision, atDoor, closed: closed2, blocked: blocked2 }) {
    requireValue(pair2?.length === 2 && [from, party2, nonce, sourceRevision, targetRevision].every(id) && atDoor === true && closed2 === false && blocked2 === false);
    const start = pair2.find((p) => p.site === from), end2 = pair2.find((p) => p.site !== from);
    requireValue(start && end2);
    return Object.freeze({ version: 1, party: party2, nonce, start, end: end2, sourceRevision, targetRevision });
  }
  function receivePassage(pair2, ticket, { to, party: party2, nonce, sourceRevision, targetRevision, pending: pending2 }) {
    requireValue(pending2 === true && ticket?.version === 1 && ticket.end?.site === to);
    const expected = passageTicket(pair2, {
      from: ticket.start?.site,
      party: party2,
      nonce,
      sourceRevision,
      targetRevision,
      atDoor: true,
      closed: false,
      blocked: false
    });
    requireValue(JSON.stringify(expected) === JSON.stringify(ticket));
    return expected.end;
  }

  // Field west door adapter
  var pair = readPassage(...define_PORTALS_default);
  var here = document.documentElement.dataset.map;
  var town = here === "phandalin";
  var there = town ? "stonehill" : "phandalin";
  var prefix = "phandelver:west-door:1.2:";
  var incoming = new URLSearchParams(location.search);
  var party = incoming.get("party");
  var pending = prefix + "pending";
  var checkpoint = (p) => prefix + "outbound:" + p;
  var valid = (ok) => {
    if (!ok) throw Error("The passage is no longer valid.");
  };
  var at = (key) => document.getElementById(key);
  var end = () => {
    const desk = document.querySelector("lm-display")?.shadowRoot;
    desk?.getElementById("blackout")?.click();
    desk?.getElementById("endShow")?.click();
  };
  var rev = (site) => {
    const raw = localStorage.getItem(prefix + site);
    if (raw === null) return "0";
    const record = JSON.parse(raw);
    valid(record.v === 1 && record.scope === site && Number.isSafeInteger(record.rev) && record.rev > 0);
    return String(record.rev);
  };
  function stale() {
    end();
    const d = document.createElement("dialog");
    d.style.cssText = "background:#fff6df;color:#2a372c;padding:24px;max-width:min(420px,80vw);font:17px/1.5 Georgia";
    d.innerHTML = '<h2>Visit kept</h2><p>This arrival is missing, stale or already used. Open your last save from the west door desk.</p><a style="color:#933f16" href="../../index.html">Back to the desk</a>';
    d.oncancel = (e) => e.preventDefault();
    document.body.append(d);
    d.showModal();
  }
  var accepted = false;

  var rejected = false;
  try {
    valid(["A", "B"].includes(party) && incoming.getAll("party").length === 1);
    valid([...incoming.keys()].every((k) => k === "party" || k === "entry"));
    if (incoming.has("entry")) {
      valid(incoming.getAll("entry").length === 1 && ["#plan", "#walk"].includes(location.hash));
      const ticket = JSON.parse(sessionStorage.getItem(pending));
      const nonce = localStorage.getItem(pending + ":" + party);
      const dest = receivePassage(pair, ticket, {
        to: here,
        party,
        nonce,
        pending: true,
        sourceRevision: rev(there),
        targetRevision: rev(here)
      });
      valid(dest.id === incoming.get("entry"));
      if (town) valid(sessionStorage.getItem(checkpoint(party)) === rev(here));
      sessionStorage.removeItem(pending);
      localStorage.removeItem(pending + ":" + party);
      if (town) sessionStorage.removeItem(checkpoint(party));
      else sessionStorage.setItem(checkpoint(party), rev(there));
      accepted = true;
    }
  } catch {
    rejected = true;
    incoming.delete("entry");
    window.addEventListener("DOMContentLoaded", stale);
  }
  function report(message) {
    at("crossing-status").textContent = message;
    at("crossing-status").scrollIntoView({ block: "nearest" });
  }
  function checkDoor() {
    if (town) {
      const { visit, mode } = trial.state;
      if (!["door", "inn"].includes(visit.stop)) return false;
      if (mode !== "walk" || !trial.live) return true;
      const [x, y] = trial.live.pose();
      const [px, py] = visit.stop === "door" ? define_STEPS_default : [pair[0].x, pair[0].y];
      return Math.hypot(x - px, y - py) <= 2;
    }
    const p = window.innVisit().pose;
    return p.floor === "ground" && p.z === 0 && Math.abs(p.y - 22.5) < 1.5 && p.x > 0 && p.x <= 8.01;
  }
  function depart(e, a) {
    e.preventDefault();
    const p = town ? trial.state.party : window.innVisit().party;
    const entry = town ? "door" : "inn";
    const href = new URL(a.href, location.href);
    try {
      valid(!rejected && ["A", "B"].includes(p) && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0);
      valid(href.protocol===location.protocol && href.host===location.host && !href.username && !href.password && href.pathname === new URL("../" + there + "/index.html", location.href).pathname && href.searchParams.get("party") === p && href.searchParams.get("entry") === entry);
      const door=window.phase1.state()
      const closed=!door.open,blocked=door.blocked
      if (closed || blocked) return report(closed ? "Open the west door first." : "Clear the threshold before crossing.");
      if (!checkDoor()) return report(town ? "Frame the Stonehill steps before crossing." : "Return to the ground floor and choose Sill view first.");
      if(!door.canCross)return report(door.reason || "Wait for the door to stop.")
      if (!town) {
        const prior = sessionStorage.getItem(checkpoint(p));
        if (!prior || prior !== rev(there)) return report((prior ? "Passage held. The town was saved since this party entered. " : "Passage held. This tab has no linked departure. ") + "Save the inn or use Save file in Guest book. Open the town from the west door desk.");
      }
      const targetRevision = rev(there);
      end();
      if (!town && window.innDirty() && !confirm("Save this position before returning to town? Cancel to stay.")) return;
      valid(window.phase1.state().canCross && checkDoor() && targetRevision === rev(there))
      window.phase1.commit(p,true)
      if (!at("save").onclick()) return report("Save failed. Keep this visit open and check storage.");
      const nonce = crypto.randomUUID();
      const ticket = passageTicket(pair, {
        from: here,
        party: p,
        nonce,
        sourceRevision: rev(here),
        targetRevision,
        atDoor: true,
        closed,
        blocked
      });
      sessionStorage.setItem(pending, JSON.stringify(ticket));
      localStorage.setItem(pending + ":" + p, nonce);
      location.assign("../" + there + "/index.html?party=" + p + "&entry=" + entry + "#walk");
    } catch {
      report("Passage held. Keep this visit open, check browser storage and open the town from the west door desk.");
    }
  }
  function bind() {
    const strip = document.createElement("div");
    strip.id="crossing-panel";
    strip.innerHTML = '<div class="door-top"><strong>West door</strong><span id="door-readout"></span></div><div class="control-pair"><button id="latch">Close door</button><button id="barricade">Block exit</button></div><div id="crossing-status" role="status"></div><a href="../../index.html">West door desk</a>';
    (town ? at("links") : at("stops")).after(strip);
    at("latch").onclick = () => {
      const s=window.phase1
      if(!s.setDoor(!s.open,s.blocked))return report("Step clear of the swing. Choose Sill view first.")
      report(s.open?(s.fraction===1?"Door open.":"Door opening. Cross once fully open."):"Door closed.")
    };
    at("barricade").onclick = () => {
      const s=window.phase1
      s.setDoor(s.open,!s.blocked)
      report(s.blocked?"Exit blocked.":"Exit clear.")
    };
    at("crossing-status").textContent = town ? "Follow the sun to the steps." : "Choose Sill view before returning to town.";
    if(town){
      let prior=null
      const updateHint=()=>{
        const stop=window.trial.state.visit.stop
        if(stop===prior)return
        prior=stop
        at("crossing-status").textContent=["door","inn"].includes(stop)?"Cross here when the door is open and clear.":"Follow the sun to the steps."
      }
      new MutationObserver(updateHint).observe(at("links"),{childList:true})
      updateHint()
    }
    const style = document.createElement("style");
    style.textContent = "#latch,#barricade{color:#173932;background:#fff2ce;border:1px solid #c8b170;font-size:14px}#latch:hover,#barricade:hover{background:#f2c479}#save.strong:hover{background:#24645a;color:white}";
    document.head.append(style);
    if (accepted) history.replaceState(null, "", "?party=" + party + location.hash);
    if (town && accepted && !rejected && trial.state.visit.stop === "inn" && !at("save").onclick()) report("Landing held in memory only. Save again before leaving.");
    if (!town && accepted && !rejected) {
      try {
        const previous = JSON.parse(phState.store.getItem("phandelver.stonehill-1.visit." + party));
        const current = window.innVisit();
        valid(current.party === party && current.pose.floor === "ground" && current.pose.x === pair[1].x && current.pose.y === pair[1].y && current.pose.bearing === pair[1].bearing);
        valid(!previous || ["party", "guest", "note", "light"].every((k) => previous[k] === current[k]));
        valid(at("save").onclick());
      } catch {
        report("Arrival held in memory only. Check the saved visit before leaving or reloading.");
      }
    }
    document.addEventListener("click", (e) => {
      const a = e.target.closest("a");
      if (a && (town ? a.closest("#links") : a.id === "town")) {
        e.stopImmediatePropagation();
        if (town && !a.getAttribute("href").includes("/stonehill/")) {
          e.preventDefault();
          report("This visit connects town and inn. Open the campaign gallery for other routes.");
          return;
        }
        depart(e, a);
      }
    }, true);
    for (const type of ["pagehide", "webglcontextlost"]) window.addEventListener(type, end, true);
    window.addEventListener("pageshow", (e) => {
      if (e.persisted) location.reload();
    });
    at("party").addEventListener(town ? "click" : "change", end, true);
    at("load").addEventListener("click", end, true);
    window.addEventListener("storage", (e) => {
      if (e.key === null || e.key === prefix + here || e.key === prefix + there) end();
    });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) end();
    });
    if (!town) {
      const watch = new MutationObserver((records) => {
        if (document.querySelector("lm-display") && records.some((r) => r.oldValue !== r.target.getAttribute("aria-pressed"))) end();
      });
      for (const el of document.querySelectorAll("[data-sheet]")) watch.observe(el, { attributes: true, attributeFilter: ["aria-pressed"], attributeOldValue: true });
    }
  }
  window.passageParams = incoming;
  window.addEventListener("DOMContentLoaded", bind);
})();

// GM plan annotation in feet, west gable frame. Player plates are separate.
window.drawOpening=(ctx,zoom,stop)=>{
  if(!['inn','door','approach'].includes(stop)||zoom>0.44)return
  const s=window.phase1
  ctx.save()
  ctx.translate(477.944246,302.555157)
  ctx.rotate(Math.PI/6)
  ctx.translate(-1.9,0)
  ctx.strokeStyle='#44241c';ctx.fillStyle='#fff2c2bc';ctx.lineWidth=.18
  ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,3.8,0,-Math.PI/2,true);ctx.closePath()
  ctx.fill();ctx.stroke()
  ctx.save();ctx.rotate(-s.fraction*Math.PI/2)
  ctx.fillStyle='#8e2e13';ctx.fillRect(-.1,-.26,3.9,.52);ctx.restore()
  if(s.blocked){ctx.strokeStyle='#a1240a';ctx.lineWidth=.42;ctx.beginPath();ctx.moveTo(-.3,.5);ctx.lineTo(4,1.9);ctx.moveTo(4,.5);ctx.lineTo(-.3,1.9);ctx.stroke()}
  ctx.restore()
}