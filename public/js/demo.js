// An invented lifter, so the app can be judged in ten seconds without an account.
// Dates are relative to today; everything else is fixed, so the demo is the same for everyone.
const DAY = 864e5;
const L = {
  bench: ['79D0BB3A', 'Bench Press (Barbell)'], incline: ['07B38369', 'Incline Bench Press (Dumbbell)'], ohp: ['demo-ohp', 'Shoulder Press (Dumbbell)'],
  lateral: ['422B08F1', 'Lateral Raise (Dumbbell)'], push: ['93A552C6', 'Triceps Pushdown'], dead: ['C6272009', 'Deadlift (Barbell)'],
  pull: ['demo-pullup', 'Pull Up'], row: ['F1D60854', 'Seated Cable Row'], curl: ['37FCC2BB', 'Bicep Curl (Dumbbell)'], face: ['demo-face', 'Face Pull'],
  squat: ['D04AC939', 'Squat (Barbell)'], rdl: ['demo-rdl', 'Romanian Deadlift (Barbell)'], ext: ['75A4F6C4', 'Leg Extension (Machine)'],
  calf: ['demo-calf', 'Standing Calf Raise (Machine)'], plank: ['demo-plank', 'Plank'],
};
// Per workout: [lift, weight, reps...] for week 0 (latest), then 1, 2 ... weeks back.
const PUSH = [
  [['bench', 82.5, 8, 8, 7], ['incline', 30, 10, 9, 9], ['ohp', 24, 9, 8, 8], ['lateral', 12, 14, 13, 12], ['push', 32.5, 12, 11, 11]],
  [['bench', 82.5, 8, 7, 6], ['incline', 30, 9, 9, 8], ['ohp', 24, 9, 9, 8], ['lateral', 12, 13, 12, 12], ['push', 32.5, 11, 10, 9]],
  [['bench', 82.5, 7, 6, 6], ['incline', 30, 9, 8, 8], ['ohp', 24, 8, 8, 8], ['lateral', 12, 12, 12, 11], ['push', 30, 12, 12, 11]],
  [['bench', 80, 9, 9, 8], ['incline', 30, 8, 8, 8], ['ohp', 24, 8, 8, 7], ['lateral', 12, 12, 11, 11], ['push', 30, 12, 11, 11]],
  [['bench', 80, 9, 8, 8], ['incline', 30, 8, 8, 7], ['ohp', 24, 8, 7, 7], ['lateral', 12, 11, 11, 10], ['push', 30, 11, 11, 10]],
  [['bench', 80, 7, 7, 6], ['incline', 27.5, 10, 9, 9], ['ohp', 22, 9, 9, 8], ['lateral', 10, 13, 13, 12], ['push', 30, 10, 10, 9]],
  [['bench', 80, 8, 8, 7], ['incline', 27.5, 10, 10, 9], ['ohp', 22, 10, 9, 9], ['lateral', 10, 14, 13, 13], ['push', 27.5, 12, 12, 11]],
  [['bench', 77.5, 9, 9, 8], ['incline', 27.5, 9, 9, 9], ['ohp', 22, 9, 9, 8], ['lateral', 10, 13, 13, 12], ['push', 27.5, 12, 11, 11]],
  [['bench', 77.5, 8, 8, 8], ['incline', 27.5, 9, 8, 8], ['ohp', 22, 9, 8, 8], ['lateral', 10, 13, 12, 12], ['push', 27.5, 11, 11, 10]],
  [['bench', 75, 9, 9, 8], ['incline', 25, 10, 10, 9], ['ohp', 22, 8, 8, 7], ['lateral', 10, 12, 12, 11], ['push', 27.5, 10, 10, 9]],
];
const PULL = [
  [['dead', 130, 5, 5, 5], ['pull', null, 9, 8, 7], ['row', 65, 10, 10, 9], ['face', 22.5, 15, 14, 13], ['curl', 14, 11, 10, 9]],
  [['dead', 130, 6, 5, 5], ['pull', null, 9, 8, 8], ['row', 65, 10, 9, 9], ['face', 22.5, 15, 14, 13], ['curl', 14, 11, 11, 10]],
  [['dead', 130, 5, 5, 4], ['pull', null, 8, 8, 7], ['row', 65, 9, 9, 8], ['face', 22.5, 15, 14, 13], ['curl', 14, 11, 10, 9]],
  [['dead', 125, 6, 6, 5], ['pull', null, 8, 7, 7], ['row', 62.5, 10, 10, 10], ['face', 22.5, 15, 14, 13], ['curl', 14, 11, 11, 10]],
  [['dead', 125, 6, 5, 5], ['pull', null, 8, 7, 6], ['row', 62.5, 10, 10, 9], ['face', 20, 15, 15, 14], ['curl', 14, 9, 9, 8]],
  [['dead', 125, 5, 5, 5], ['pull', null, 7, 7, 6], ['row', 62.5, 10, 9, 9], ['face', 20, 15, 14, 14], ['curl', 12, 12, 11, 11]],
  [['dead', 120, 6, 6, 5], ['pull', null, 7, 6, 6], ['row', 60, 11, 10, 10], ['face', 20, 14, 14, 13], ['curl', 12, 11, 11, 11]],
  [['dead', 120, 5, 5, 5], ['pull', null, 7, 6, 5], ['row', 60, 10, 10, 10], ['face', 20, 14, 13, 13], ['curl', 12, 11, 11, 10]],
  [['dead', 115, 6, 6, 6], ['pull', null, 6, 6, 5], ['row', 60, 10, 10, 9], ['face', 20, 13, 13, 12], ['curl', 12, 11, 10, 10]],
  [['dead', 115, 6, 5, 5], ['pull', null, 6, 5, 5], ['row', 57.5, 11, 10, 10], ['face', 17.5, 15, 15, 14], ['curl', 12, 10, 10, 9]],
];
const LEGS = [
  [['squat', 107.5, 6, 6, 6], ['rdl', 90, 10, 9, 9], ['ext', 55, 13, 12, 12], ['calf', 80, 13, 12, 11], ['plank', 75, 60]],
  [['squat', 107.5, 6, 6, 5], ['rdl', 90, 9, 9, 8], ['ext', 55, 12, 12, 11], ['calf', 80, 14, 13, 12], ['plank', 70, 60]],
  [['squat', 107.5, 5, 5, 5], ['rdl', 90, 9, 8, 8], ['ext', 55, 12, 11, 11], ['calf', 80, 14, 14, 13], ['plank', 70, 55]],
  [['squat', 105, 7, 6, 6], ['rdl', 87.5, 9, 9, 9], ['ext', 52.5, 13, 12, 12], ['calf', 80, 15, 14, 14], ['plank', 60, 60]],
  [['squat', 105, 6, 6, 6], ['rdl', 87.5, 9, 9, 8], ['ext', 52.5, 12, 12, 12], ['calf', 75, 15, 15, 14], ['plank', 60, 55]],
  [['squat', 105, 5, 5, 5], ['rdl', 85, 9, 8, 8], ['ext', 52.5, 11, 11, 10], ['calf', 75, 14, 13, 13], ['plank', 50, 45]],
  [['squat', 102.5, 7, 7, 6], ['rdl', 85, 10, 9, 9], ['ext', 50, 13, 13, 12], ['calf', 75, 15, 14, 14], ['plank', 60, 50]],
  [['squat', 102.5, 6, 6, 6], ['rdl', 85, 9, 9, 9], ['ext', 50, 13, 12, 12], ['calf', 75, 14, 14, 13], ['plank', 55, 50]],
  [['squat', 100, 7, 7, 6], ['rdl', 82.5, 10, 9, 9], ['ext', 50, 12, 12, 11], ['calf', 70, 16, 15, 14], ['plank', 50, 50]],
  [['squat', 100, 6, 6, 6], ['rdl', 80, 10, 10, 10], ['ext', 47.5, 13, 12, 12], ['calf', 70, 15, 14, 14], ['plank', 45, 45]],
];
export function demo(now = Date.now()) {
  const noon = new Date(now);
  noon.setHours(18, 10, 0, 0);
  const out = [];
  const add = (title, key, weeks, offset) =>
    weeks.forEach((lifts, k) => {
      const start = +noon - (offset + 7 * k) * DAY;
      out.push({
        id: `demo-${key}-${k}`, title, routine: `demo-${key}`, start: new Date(start).toISOString(), end: new Date(start + 68 * 6e4).toISOString(),
        exercises: lifts.map(([name, w, ...reps]) => ({
          id: L[name][0], title: L[name][1],
          sets: name === 'plank' ? [w, ...reps].map((s) => ({ t: 'normal', w: null, r: null, s, d: null })) : reps.map((r) => ({ t: 'normal', w, r, s: null, d: null })),
        })),
      });
    });
  add('Push Day', 'push', PUSH, 1);
  add('Leg Day', 'legs', LEGS, 3);
  add('Pull Day', 'pull', PULL, 5);
  return out;
}
