// Talks to the server.
const call = async (path, m) => {
  const r = await fetch('/api/' + path, m && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(m) });
  const o = await r.json(); if (!r.ok) throw Error(o.error); return o;
};
const link = await call('link'), local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
export default {
  demo: false,
  address: local ? link.urls[0] ?? location.origin : location.origin, // phones cannot open "localhost"
  choices: local ? link.urls : [],
  teacherLink: link.path,
  classes: () => call('classes'),
  make: (course, names, tint) => call('class', { course, names, tint }),
  run: (id, m) => call('class/' + id, m),
  attendance: (id) => call(`class/${id}/attendance`),
  csv: (id) => `/api/class/${id}/attendance.csv`,
  get link() { return `${this.address}/join`; },
  code(key) { return `${this.address}/${key}`.toUpperCase(); },
  open(id, show, online) {
    const line = new EventSource(`/api/class/${id}/live`);
    line.onmessage = (e) => { online(true); show(JSON.parse(e.data)); }; line.onopen = () => online(true); line.onerror = () => online(false);
    return () => line.close();
  },
};
