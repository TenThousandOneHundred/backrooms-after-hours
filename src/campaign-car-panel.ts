export const carPaint = {
  red: 0xb43a31, blue: 0x416fa6, green: 0x657f4a, yellow: 0xd4ae38,
} as const;
export type CarColor = keyof typeof carPaint;

export function matchesCarCall(cars: readonly CarColor[], buttons: readonly CarColor[]) {
  return cars.length === buttons.length &&
    Object.keys(carPaint).every(color =>
      cars.filter(car => car === color).length === buttons.filter(button => button === color).length);
}
