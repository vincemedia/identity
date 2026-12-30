export type Arrival = 'still' | 'enter' | 'select' | 'issued' | 'first';

export function cardTiming(arrival: Arrival) {
  return {
    duration: arrival === 'select' ? 380 : 520,
    delay: arrival === 'first' ? 120 : 0,
    distance: arrival === 'select' ? 14 : 42,
  };
}

// A cubic ease-out covers 93% of the distance in the first 300ms without overshooting.
export function cardPose(progress: number, pressure: number, distance: number) {
  'worklet';
  const remaining = (1 - progress) ** 3;
  return {
    translateY: -distance * remaining + 2 * pressure,
    scale: (1 - 0.015 * remaining) * (1 - 0.015 * pressure),
    shadow: (1 - 0.8 * remaining) * (1 - 0.42 * pressure),
  };
}
