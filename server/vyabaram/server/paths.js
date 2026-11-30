'use strict';

const os = require('node:os');
const path = require('node:path');

// Outside the app folder so shop records survive redeploys.
const DATA_DIR = process.env.VYABARAM_DB_PATH
  ? path.dirname(process.env.VYABARAM_DB_PATH)
  : path.join(os.homedir(), '.vyabaram');

module.exports = { DATA_DIR };
