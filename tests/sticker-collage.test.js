const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const {
  animalsConfig,
  orderName,
  MAMMAL_ORDER_NAMES,
  buildStickerIndex,
  matchSticker,
  matchTaxonSticker,
  stickerUrls,
  stickerWeight,
  monthsLabel,
  centerText,
  periodStart,
  dayBefore,
  priorQueryParams,
  collageWhat,
  collageQueryParams,
  layoutCollage,
} = require("../sticker-collage.js");

function readIndex(file) {
  const source = fs.readFileSync(path.join(__dirname, "..", file), "utf8");
  return JSON.parse(source.slice(source.indexOf("{"), source.lastIndexOf("}") + 1));
}
const index = buildStickerIndex(readIndex("bird-stickers-data.js"), "bird");
const mammals = buildStickerIndex(readIndex("mammal-stickers-data.js"), "mammal");

test("matchSticker finds species by their current name", () => {
  const sticker = matchSticker(index, "Turdus rufiventris");
  assert.equal(sticker.stem, "Turdus_rufiventris");
  assert.equal(sticker.order, "Passeriformes");
  assert.equal(sticker.family, "Turdidae");
  assert.ok(sticker.massG > 0);
});

test("matchSticker uses a former species' own sticker", () => {
  assert.equal(matchSticker(index, "Anas carolinensis").stem, "Anas_crecca.carolinensis");
  assert.equal(matchSticker(index, "Anas crecca carolinensis").stem, "Anas_crecca.carolinensis");
});

test("matchSticker falls back to a spelling variant in the same genus", () => {
  assert.equal(matchSticker(index, "Pica nuttalli").stem, "Pica_nuttallii");
  assert.equal(matchSticker(index, "Ramphocelus bresilius").stem, "Ramphocelus_bresilia");
  assert.equal(matchSticker(index, "Icterus bullockii").stem, "Icterus_bullockiorum");
  assert.equal(matchSticker(index, "Cyanocorax caeruleus").stem, "Cyanocorax_coeruleus");
});

test("matchSticker returns null for unknown names", () => {
  assert.equal(matchSticker(index, "Foo bar"), null);
  assert.equal(matchSticker(index, "Turdus"), null);
});

test("every sticker has a mass, estimated from its family when AVONET has none", () => {
  assert.ok(index.stickers.every((sticker) => sticker.massG > 0));
});

test("stickerUrls points at the pinned original files", () => {
  const [primary, fallback] = stickerUrls(matchSticker(index, "Turdus rufiventris"));
  assert.equal(
    primary,
    `https://cdn.jsdelivr.net/gh/alchaincyf/huashu-bird-sticker@${index.tag}/stickers/Passeriformes/Turdidae/Turdus_rufiventris.webp`
  );
  assert.match(fallback, /^https:\/\/raw\.githubusercontent\.com\//);
});

test("bird stickers are pinned to an upstream commit, not a branch", () => {
  assert.match(index.tag, /^[0-9a-f]{40}$/);
});

test("mammal stickers come from their own repository, pinned to a commit", () => {
  const deer = matchSticker(mammals, "Odocoileus virginianus");
  assert.equal(deer.key, "mammal/Odocoileus_virginianus");
  assert.equal(deer.familyEnglish, "Deer");
  const [primary, fallback] = stickerUrls(deer);
  assert.equal(
    primary,
    `https://cdn.jsdelivr.net/gh/glauberramos/mammal-stickers@${mammals.tag}/stickers/Artiodactyla/Cervidae/Odocoileus_virginianus.webp`
  );
  assert.match(fallback, /^https:\/\/raw\.githubusercontent\.com\/glauberramos\/mammal-stickers\//);
  assert.match(mammals.tag, /^[0-9a-f]{40}$/);
});

test("every mammal sticker has a mass and an English family name", () => {
  assert.ok(mammals.stickers.length > 2000);
  assert.ok(mammals.stickers.every((sticker) => sticker.massG > 0));
  assert.ok(mammals.stickers.every((sticker) => sticker.familyEnglish));
  assert.ok(mammals.stickers.every((sticker) => sticker.order in MAMMAL_ORDER_NAMES));
  assert.equal(orderName("Chiroptera"), "Bats");
  assert.equal(orderName("Passeriformes"), "Perching birds");
});

test("sticker keys are unique across birds and mammals", () => {
  const keys = new Set(index.stickers.concat(mammals.stickers).map((sticker) => sticker.key));
  assert.equal(keys.size, index.stickers.length + mammals.stickers.length);
});

test("matchTaxonSticker matches each taxon against its own class", () => {
  const both = { Aves: index, Mammalia: mammals };
  const deer = { name: "Odocoileus virginianus", iconic_taxon_name: "Mammalia" };
  const thrush = { name: "Turdus rufiventris", iconic_taxon_name: "Aves" };
  assert.equal(matchTaxonSticker(both, deer).kind, "mammal");
  assert.equal(matchTaxonSticker(both, thrush).kind, "bird");
  // A class the collage doesn't show matches nothing.
  assert.equal(matchTaxonSticker({ Aves: index }, deer), null);
  // Without an iconic taxon, every index is tried.
  assert.equal(matchTaxonSticker(both, { name: "Odocoileus virginianus" }).kind, "mammal");
  assert.equal(matchTaxonSticker(both, null), null);
});

test("stickerWeight: true size grows faster with mass than the evened-out size", () => {
  const even = stickerWeight(1000, false) / stickerWeight(10, false);
  const real = stickerWeight(1000, true) / stickerWeight(10, true);
  assert.ok(real > even);
});

function ellipseMask() {
  const width = 30;
  const height = 40;
  const data = new Uint8Array(width * height);
  let covered = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (((x - 15) / 14) ** 2 + ((y - 20) / 19) ** 2 < 1) {
        data[y * width + x] = 1;
        covered++;
      }
    }
  }
  return { mask: { width, height, data }, opaque: covered / data.length };
}

function sampleBirds(count) {
  return Array.from({ length: count }, (_, i) => {
    const { mask, opaque } = ellipseMask();
    return { key: `bird${i}`, massG: 5 + ((i * 37) % 400) * 3, aspect: 0.75, opaque, mask };
  });
}

function overlaps(a, b) {
  // Shrink to the ellipse inside each box: boxes may touch at the corners.
  const ax = a.x + a.w / 2;
  const ay = a.y + a.h / 2;
  const bx = b.x + b.w / 2;
  const by = b.y + b.h / 2;
  return Math.abs(ax - bx) < ((a.w + b.w) / 2) * 0.7 && Math.abs(ay - by) < ((a.h + b.h) / 2) * 0.7;
}

test("layoutCollage places every bird inside the page without overlaps", () => {
  const birds = sampleBirds(60);
  const hole = { shape: "ellipse", x: 650, y: 350, w: 300, h: 200 };
  const { placements } = layoutCollage(birds, { width: 1600, height: 900, reserve: [hole] });
  assert.equal(placements.length, birds.length);
  for (const p of placements) {
    assert.ok(
      p.x >= 0 && p.y >= 0 && p.x + p.w <= 1600 && p.y + p.h <= 900,
      `${p.key} is off the page`
    );
    const cx = p.x + p.w / 2;
    const cy = p.y + p.h / 2;
    assert.ok(((cx - 800) / 150) ** 2 + ((cy - 450) / 100) ** 2 > 1, `${p.key} sits on the count`);
  }
  for (let i = 0; i < placements.length; i++) {
    for (let j = i + 1; j < placements.length; j++) {
      assert.ok(
        !overlaps(placements[i], placements[j]),
        `${placements[i].key} overlaps ${placements[j].key}`
      );
    }
  }
});

test("layoutCollage puts the heaviest birds nearest the middle", () => {
  const birds = sampleBirds(80);
  const { placements } = layoutCollage(birds, {
    width: 1600,
    height: 900,
    reserve: [{ shape: "ellipse", x: 650, y: 350, w: 300, h: 200 }],
  });
  const mass = new Map(birds.map((bird) => [bird.key, bird.massG]));
  const distance = (p) => Math.hypot((p.x + p.w / 2 - 800) / 1600, (p.y + p.h / 2 - 450) / 900);
  const byMass = placements.slice().sort((a, b) => mass.get(b.key) - mass.get(a.key));
  const mean = (list) => list.reduce((sum, p) => sum + distance(p), 0) / list.length;
  assert.ok(mean(byMass.slice(0, 10)) < mean(byMass.slice(-10)));
});

test("layoutCollage is deterministic", () => {
  const options = { width: 1600, height: 900, reserve: [{ x: 700, y: 400, w: 200, h: 100 }] };
  const a = layoutCollage(sampleBirds(30), options);
  const b = layoutCollage(sampleBirds(30), options);
  assert.deepEqual(a, b);
});

test("monthsLabel names runs, lists the rest, and drops none or all", () => {
  assert.equal(monthsLabel([]), "");
  assert.equal(monthsLabel([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]), "");
  assert.equal(monthsLabel([7]), "Jul");
  assert.equal(monthsLabel([6, 7, 8]), "Jun–Aug");
  assert.equal(monthsLabel([12, 1, 2]), "Dec–Feb");
  assert.equal(monthsLabel([1, 3]), "Jan, Mar");
});

test("collageQueryParams builds the species_counts filters", () => {
  const params = new URLSearchParams(
    collageQueryParams({
      username: "pampasorro",
      placeId: "6878",
      d1: "2025-01-01",
      d2: "2025-12-31",
      months: [12, 1, 2],
      evidence: "sounds",
      quality: "research",
      establishment: "endemic",
      wild: true,
    })
  );
  assert.equal(params.get("user_login"), "pampasorro");
  assert.equal(params.get("taxon_id"), "3");
  assert.equal(params.get("hrank"), "species");
  assert.equal(params.get("place_id"), "6878");
  assert.equal(params.get("d1"), "2025-01-01");
  assert.equal(params.get("d2"), "2025-12-31");
  assert.equal(params.get("month"), "1,2,12");
  assert.equal(params.get("sounds"), "true");
  assert.equal(params.get("quality_grade"), "research");
  assert.equal(params.get("endemic"), "true");
  assert.equal(params.get("captive"), "false");
});

test("collageQueryParams leaves out unset filters and all-twelve months", () => {
  const params = new URLSearchParams(
    collageQueryParams({
      username: "a b",
      taxonId: 7823,
      projectId: "123",
      year: "2024",
      months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    })
  );
  assert.equal(params.get("user_login"), "a b");
  assert.equal(params.get("taxon_id"), "7823");
  assert.equal(params.get("project_id"), "123");
  assert.equal(params.get("year"), "2024");
  for (const key of [
    "month",
    "place_id",
    "photos",
    "sounds",
    "verifiable",
    "quality_grade",
    "native",
    "captive",
    "d1",
  ]) {
    assert.equal(params.has(key), false, key);
  }
});

test("layoutCollage keeps birds out of a superellipse hole", () => {
  const hole = { shape: "ellipse", power: 3, x: 600, y: 330, w: 400, h: 240 };
  const { placements } = layoutCollage(sampleBirds(50), {
    width: 1600,
    height: 900,
    reserve: [hole],
  });
  assert.equal(placements.length, 50);
  for (const p of placements) {
    const u = Math.abs((p.x + p.w / 2 - 800) / 200);
    const v = Math.abs((p.y + p.h / 2 - 450) / 120);
    assert.ok(u ** 3 + v ** 3 > 1, `${p.key} sits in the hole`);
  }
});

test("layoutCollage keeps true-size proportions when the biggest birds hit the size cap", () => {
  // A few birds with a wide mass range: the big ones would overflow the cap.
  const masses = [8000, 3000, 900, 250, 40];
  const birds = masses.map((massG, i) => {
    const { mask, opaque } = ellipseMask();
    return { key: `bird${i}`, massG, aspect: 0.75, opaque, mask };
  });
  const { placements } = layoutCollage(birds, { width: 1600, height: 900, trueSize: true });
  assert.equal(placements.length, masses.length);
  const height = new Map(placements.map((p) => [p.key, p.h]));
  for (let i = 1; i < masses.length; i++) {
    const expected = Math.cbrt(masses[0] / masses[i]);
    const actual = height.get("bird0") / height.get(`bird${i}`);
    assert.ok(Math.abs(actual - expected) < 1e-9, `bird0 / bird${i}: ${actual} vs ${expected}`);
  }
  assert.ok(Math.max(...placements.map((p) => p.h)) <= 900 * 0.36 + 1e-9);
});

test("layoutCollage fills the page when one animal is far heavier than the rest", () => {
  // Mammals, like a Brazilian list: a right whale (23 t), a manatee, two
  // dolphins and a sea lion among capybaras, peccaries, monkeys, opossums,
  // guinea pigs and bats. Shrinking everyone to fit the whale under the size
  // cap left the collage a small island in the middle of the page.
  const giants = [2.3e7, 433333, 175000, 45000];
  const masses = [
    ...giants,
    150000,
    48000,
    35000,
    25000,
    9000,
    6937,
    5000,
    4000,
    3500,
    3000,
    2500,
    1500,
    1200,
    900,
    800,
    549,
    400,
    300,
    200,
    150,
    100,
    60,
    40,
    25,
    14,
    13,
  ];
  // The sea mammals are wide stickers, so they hit the cap first.
  const wide = { width: 78, height: 30, data: new Uint8Array(78 * 30).fill(1) };
  const birds = masses.map((massG, i) => {
    const { mask, opaque } = ellipseMask();
    return giants.includes(massG)
      ? { key: `animal${i}`, massG, aspect: 2.6, opaque: 0.6, mask: wide }
      : { key: `animal${i}`, massG, aspect: 0.75, opaque, mask };
  });
  const width = 1600;
  const height = 2000;
  const { placements } = layoutCollage(birds, {
    width,
    height,
    reserve: [{ x: 500, y: 750, w: 600, h: 500 }],
  });
  assert.equal(placements.length, birds.length);
  const area = placements.reduce((sum, p) => sum + p.w * p.h, 0);
  assert.ok(
    area / (width * height) > 0.3,
    `stickers cover ${((100 * area) / (width * height)).toFixed(1)}% of the page`
  );
  assert.ok(Math.max(...placements.map((p) => p.h)) <= height * 0.36 + 1e-9);
  // Among stickers of the same shape, heavier animals still come out bigger,
  // and the whale is the widest sticker on the page.
  const byKey = new Map(birds.map((bird) => [bird.key, bird]));
  const covered = (p) => p.w * p.h * byKey.get(p.key).opaque;
  for (const aspect of [0.75, 2.6]) {
    const byMass = placements
      .filter((p) => byKey.get(p.key).aspect === aspect)
      .sort((a, b) => byKey.get(b.key).massG - byKey.get(a.key).massG);
    for (let i = 1; i < byMass.length; i++) {
      assert.ok(
        covered(byMass[i - 1]) >= covered(byMass[i]) - 1e-6,
        `${byMass[i - 1].key} is smaller than ${byMass[i].key}`
      );
    }
  }
  const widest = placements.reduce((a, b) => (b.w > a.w ? b : a));
  assert.equal(byKey.get(widest.key).massG, 2.3e7);
  // Only the giants give way: the rest keep their exact sizes, so a coypu
  // (7 kg) still comes out clearly bigger than a guinea pig (550 g).
  const ordinary = placements.filter((p) => byKey.get(p.key).massG < 10000);
  const perWeight = ordinary.map((p) => covered(p) / Math.pow(byKey.get(p.key).massG, 0.4));
  for (const value of perWeight) {
    assert.ok(
      Math.abs(value / perWeight[0] - 1) < 1e-6,
      `sizes don't follow mass: ${perWeight.join(", ")}`
    );
  }
});

test("centerText swaps in the typed lines and keeps the automatic ones for blanks", () => {
  const auto = {
    who: "@pampasorro",
    count: "63",
    what: "bird species",
    where: "Encruzilhada do Sul",
  };
  assert.deepEqual(centerText(auto, { who: " Glauber ", what: "", where: "Parque Podocarpus" }), {
    who: "Glauber",
    count: "63",
    what: "bird species",
    where: "Parque Podocarpus",
  });
  assert.deepEqual(centerText(auto, { what: "Lifers", where: "   " }), { ...auto, what: "Lifers" });
  assert.deepEqual(centerText(auto, null), auto);
  // The count can't be typed over.
  assert.equal(centerText(auto, { count: "999" }).count, "63");
});

test("periodStart is the from date or 1 January, and empty with no start", () => {
  assert.equal(periodStart({ d1: "2026-11-20", d2: "2026-11-22" }), "2026-11-20");
  assert.equal(periodStart({ year: "2025" }), "2025-01-01");
  assert.equal(periodStart({ d2: "2026-11-22" }), "");
  assert.equal(periodStart({}), "");
});

test("dayBefore steps back across months and years", () => {
  assert.equal(dayBefore("2026-11-20"), "2026-11-19");
  assert.equal(dayBefore("2026-03-01"), "2026-02-28");
  assert.equal(dayBefore("2024-03-01"), "2024-02-29");
  assert.equal(dayBefore("2026-01-01"), "2025-12-31");
});

test("priorQueryParams asks for the collage's own taxa", () => {
  assert.match(priorQueryParams("me", "2026-01-01", false, [3, 40151]), /&taxon_id=3,40151&/);
  assert.match(priorQueryParams("me", "2026-01-01", false, [40151]), /&taxon_id=40151&/);
});

test("collageQueryParams asks for the collage's taxa unless a group is chosen", () => {
  assert.match(
    collageQueryParams({ username: "me", taxa: animalsConfig("both").taxa }),
    /&taxon_id=3,40151&/
  );
  assert.match(
    collageQueryParams({ username: "me", taxa: [40151], taxonId: 41573 }),
    /&taxon_id=41573&/
  );
  assert.match(collageQueryParams({ username: "me" }), /&taxon_id=3&/);
});

test("collageWhat uses the collage's own noun", () => {
  assert.equal(collageWhat({ noun: animalsConfig("mammals").noun }), "mammal species");
  assert.equal(
    collageWhat({ noun: animalsConfig("both").noun, status: "threatened" }),
    "threatened bird & mammal species"
  );
  assert.equal(animalsConfig("nope").noun, "bird species");
});

test("priorQueryParams asks for every bird seen before the period, anywhere", () => {
  assert.equal(
    priorQueryParams("pampa sorro", "2026-11-20", true),
    "user_login=pampa%20sorro&taxon_id=3&hrank=species&d2=2026-11-19&captive=false"
  );
  assert.equal(
    priorQueryParams("pampasorro", "2026-01-01", false),
    "user_login=pampasorro&taxon_id=3&hrank=species&d2=2025-12-31"
  );
});

test("collageWhat names lifers, status and group", () => {
  assert.equal(collageWhat({}), "bird species");
  assert.equal(collageWhat({ lifers: true }), "lifers");
  assert.equal(
    collageWhat({ status: "threatened endemic", lifers: true }),
    "threatened endemic lifers"
  );
  assert.equal(collageWhat({ status: "threatened" }), "threatened bird species");
  assert.equal(collageWhat({ group: "Grebes" }), "Grebes");
  assert.equal(collageWhat({ group: "Grebes", lifers: true }), "lifers · Grebes");
  assert.equal(
    collageWhat({ group: "Grebes", status: "threatened", lifers: true }),
    "threatened lifers · Grebes"
  );
});
