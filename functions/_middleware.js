import { filmResponse } from "../store/film-response.js";
import { handle } from "../commerce/http.js";
export const onRequest = (ctx) =>
  handle(
    ctx.request,
    ctx.env,
    () => filmResponse(ctx.request, () => ctx.next()),
    (p) => ctx.waitUntil(p),
  );
