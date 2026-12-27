// The Pages project `nestedflow` only lends the site its address, nestedflow.pages.dev.
// shortcut: every file counts as a request, upload the static files here when 100,000 a day gets near.
const front = { fetch: (request, env) => env.APP.fetch(request) };

export default front;
