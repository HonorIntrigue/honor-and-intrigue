import { systemID } from '../constants.mjs';

/**
 * Determine the range band key for a ranged attack.
 * @param {Number} distance The distance to the target in feet.
 * @param {Number} rangeIncrement The weapon's range increment in feet.
 * @returns {String|undefined} The range band key from `hi.CONFIG.rangeBands`, or undefined if rangeIncrement is not a positive number.
 */
export function determineRangeBand(distance, rangeIncrement) {
  if (!Number.isFinite(rangeIncrement) || rangeIncrement <= 0) return undefined;

  // Point blank: less than half a range increment
  if (distance < rangeIncrement / 2) return 'pointBlank';

  // Count how many full range increments the distance spans (1 = short, 2 = medium, etc.)
  const increments = Math.ceil(distance / rangeIncrement);

  switch (increments) {
    case 1:
      return 'short';
    case 2:
      return 'medium';
    case 3:
      return 'long';
    case 4:
      return 'distant';
    default:
      return 'extreme';
  }
}

/**
 * @typedef {Object} ManeuverOutcome
 * @property {Number} difference The difference between the maneuver total and the target DC.
 * @property {String<ROLL_OUTCOME.key>} result The outcome result key, taken from the `ROLL_OUTCOME` enum.
 */
/**
 * Determine the outcome of a roll.
 * @param {HonorIntrigueRoll} roll
 * @returns {ManeuverOutcome}
 */
export function determineManeuverOutcome(roll) {
  const useD10 = game.settings.get(systemID, 'd10') === true;
  const targetDC = useD10 ? 12 : 9;
  const outcomes = hi.CONFIG.ROLL_OUTCOME;
  let outcome = outcomes.Success;

  const { terms, total } = roll;
  const baseDiceTerm = terms[0];
  const [d1, d2] = baseDiceTerm.values;
  const baseTotal = baseDiceTerm.total;

  // Determine automatic crit/fail results.
  // CritFail on [1,1] or a total of 2-3 when using d10s
  // CritSuccess on [6,6] or a total of 19-20 when using d10s
  if ((d1 === d2 && d1 === 1) || (useD10 && baseTotal === 3)) {
    if (total < targetDC) outcome = outcomes.CritFailure;
    else outcome = outcomes.Failure;
  } else if ((d1 === d2 && d1 === baseDiceTerm.faces) || (useD10 && baseTotal === 19)) {
    if (total >= targetDC) outcome = outcomes.CritSuccess;
    else outcome = outcomes.Success;
  } else if (total < targetDC) {
    outcome = outcomes.Failure;
  }

  return { difference: total - targetDC, result: outcome.key };
}
