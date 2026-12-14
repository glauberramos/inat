const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const { buildStickerIndex, matchSticker } = require("../sticker-collage.js");

function load(file) {
  const context = {};
  vm.createContext(context);
  const source = fs.readFileSync(path.join(__dirname, "..", file), "utf8");
  vm.runInContext(source.replace(/^const /gm, "var "), context);
  return context;
}

const stickerData = load("bird-stickers-data.js").BIRD_STICKERS;
const { BIRDS_PORTO_ALEGRE, BIRD_STICKER_SOURCE } = load("birds-porto-alegre-data.js");
const index = buildStickerIndex(stickerData, "bird");

test("Porto Alegre stickers come from the commit bird-stickers-data.js pins", () => {
  assert.equal(BIRD_STICKER_SOURCE.repo, stickerData.repo);
  assert.equal(BIRD_STICKER_SOURCE.tag, stickerData.tag);
});

test("every Porto Alegre bird has the sticker its scientific name matches", () => {
  for (const bird of BIRDS_PORTO_ALEGRE) {
    const sticker = matchSticker(index, bird.scientificName);
    assert.ok(sticker, `${bird.scientificName} has no sticker`);
    assert.equal(
      bird.sticker,
      `${sticker.order}/${sticker.family}/${sticker.stem}`,
      bird.scientificName
    );
  }
});
