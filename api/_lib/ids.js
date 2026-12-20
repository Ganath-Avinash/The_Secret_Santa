// One strict id check for every route. The old pattern /^[0-9a-f-]{36}$/ also accepted 36 dashes, which then crashed
// the database cast and answered 500 instead of 400.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (s) => typeof s === 'string' && UUID.test(s);
