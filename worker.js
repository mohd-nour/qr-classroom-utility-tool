// QR Classroom on Cloudflare. Every class gets a small object of its own that passes messages and stores nothing.
import { Hub, site } from './relay.js';

export class Classroom {
  constructor() { this.hub = new Hub(); }
  fetch(req) { return this.hub.fetch(req); }
}

export default {
  fetch: (req, env) => site(req, {
    file: (p) => env.ASSETS.fetch(new URL(p, req.url)),
    hub: (room, r) => env.CLASSROOM.get(env.CLASSROOM.idFromName(room)).fetch(r),
  }),
};
