// 0.4.0 dropped the `./testing` subpath; the root export carries the same rules.
import plugin from "@interfere/landmines";

import { withModes } from "../modes/wrap.ts";

/** `@interfere/landmines/testing` with a `mode` option on every rule. Register it as `{ name: "landmines", specifier: "<this file>" }`. */
export default withModes(plugin);
