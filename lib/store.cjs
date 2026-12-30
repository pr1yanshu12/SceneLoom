'use strict';

const fs = require('node:fs');
const path = require('node:path');

/**
 * Create a local atomic JSON file storage adapter.
 * Open-core seam: future storage backends (SQLite, Postgres, cloud sync) can
 * implement the same `{ readWorkspace, writeWorkspace, writeBrief }` interface.
 *
 * @param {object} options
 * @param {string} options.dataFile - Path to studio-data.json
 * @param {string} options.briefsDir - Directory for CreatorOS-review.json
 * @param {typeof fs} [options.fsImpl] - Optional filesystem implementation for isolated tests
 */
function createJsonStore({ dataFile, briefsDir, fsImpl = fs }) {
  function readJson(filePath) {
    if (!fsImpl.existsSync(filePath)) return null;
    return JSON.parse(fsImpl.readFileSync(filePath, 'utf8'));
  }

  function writeAtomic(filePath, payload) {
    const dir = path.dirname(filePath);
    if (fsImpl.mkdirSync) {
      fsImpl.mkdirSync(dir, { recursive: true });
    }
    const tmpPath = `${filePath}.new`;
    fsImpl.writeFileSync(tmpPath, JSON.stringify(payload, null, 2));
    fsImpl.renameSync(tmpPath, filePath);
  }

  return {
    readWorkspace() {
      return readJson(dataFile);
    },
    writeWorkspace(workspace) {
      writeAtomic(dataFile, workspace);
    },
    writeBrief(brief) {
      writeAtomic(path.join(briefsDir, 'SceneLoom-review.json'), brief);
    },
  };
}

module.exports = {
  createJsonStore,
};
