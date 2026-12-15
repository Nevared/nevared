import { handle } from "../commerce/http.js";
export const onRequest = (ctx) =>
  handle(
    ctx.request,
    ctx.env,
    () => ctx.next(),
    (p) => ctx.waitUntil(p),
  );
