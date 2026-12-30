// @param: slider | lift | Lift | 17 | 0-40
// @param: slider | index | Index | 0 | 0-100

const lift = 17;
const index = 0;
const phase = (index * 0.137 + 0.11) % 1;
const bounceVal = 0.62 + 0.28 * phase;
const wiggleVal = 0.38 + 0.20 * phase;