import * as exa from "./web/exa.mjs";
import * as keenable from "./web/keenable.mjs";
import * as anysearch from "./web/anysearch.mjs";
import * as tavily from "./web/tavily.mjs";
import * as parallel from "./web/parallel.mjs";
import * as npm from "./platform/npm.mjs";
import * as hn from "./platform/hn.mjs";
import * as stackoverflow from "./platform/stackoverflow.mjs";
import * as wikipedia from "./platform/wikipedia.mjs";
import * as juejin from "./platform/juejin.mjs";
import * as bilibili from "./platform/bilibili.mjs";
import * as qiita from "./platform/qiita.mjs";

export const WEB_ADAPTERS = { exa, keenable, anysearch, tavily, parallel };
export const PLATFORM_ADAPTERS = { npm, hn, stackoverflow, wikipedia, juejin, bilibili, qiita };
