// Each entry is a list of three vectors: v1, v2, v3.
const WORKED = [[2, 1, 2], [0, 2, 2], [2, 1, -1]]; // R comes out in whole numbers

export const samples = {
  worked: () => WORKED,
  perpendicular: () => [[2, 0, 0], [0, 2, 0], [1, -1, 2]],
  parallel: () => [[2, 1, 2], [2, 1.4, 2], [2, 1, -1]],
  reversed: () => [...WORKED].reverse(),
  dependent: () => [WORKED[0], WORKED[1], [2, 3, 4]],
  identity: () => [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
  random: () => Array.from({ length: 3 }, () => (
    Array.from({ length: 3 }, () => Math.floor(Math.random() * 9) - 4)
  )),
};
