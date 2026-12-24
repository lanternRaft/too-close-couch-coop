export const hornRest = 0.33;
/** Whether two starts of one horn are one press, which the room heard a moment
 *  after the driver's page did: two presses are never this close. */
export const isSamePress = (one: number, other: number) => Math.abs(one - other) < hornRest - 0.01;
