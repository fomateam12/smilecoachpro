const paths = {
  studio:
    "M4 6h4l1.5-2h5L16 6h4a2 2 0 012 2v10a2 2 0 01-2 2H4a2 2 0 01-2-2V8a2 2 0 012-2ZM16 13a4 4 0 11-8 0 4 4 0 018 0Z",
  profile:
    "M10 4C9 10 8 11 2 12c6 1 7 2 8 8 1-6 2-7 8-8-6-1-7-2-8-8ZM19 2v6m-3-3h6m-3 11v5m-2.5-2.5h5",
  progress: "M4 20v-6m7 6V9m7 11V4",
  help: "M22 12a10 10 0 11-20 0 10 10 0 0120 0ZM9 9a3 3 0 116 0c0 2-3 2-3 4m0 3v.3",
  world:
    "M22 12a10 10 0 11-20 0 10 10 0 0120 0ZM2 12h20M12 2q-8 10 0 20 8-10 0-20",
  share:
    "M12 14V2m-4 4 4-4 4 4M7 10H5a2 2 0 00-2 2v7a2 2 0 002 2h14a2 2 0 002-2v-7a2 2 0 00-2-2h-2",
  plus: "M12 5v14M5 12h14",
  prev: "M15 6l-6 6 6 6",
  next: "M9 6l6 6-6 6",
  close: "M6 6l12 12M6 18 18 6",
  image:
    "M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2ZM3 17l5-5 4 4 4-5 5 6M10 8a1.5 1.5 0 11-3 0 1.5 1.5 0 013 0Z",
  lock: "M6 10h12q2 0 2 2v7q0 2-2 2H6q-2 0-2-2v-7q0-2 2-2ZM7 10V7a5 5 0 0110 0v3m-5 4v3",
  smile:
    "M21.5 12a9.5 9.5 0 11-19 0 9.5 9.5 0 0119 0ZM8.5 9v.7m7-.7v.7M8 14q4 5 8 0",
  angle:
    "M8 4q7-4 11 3t-1 12q-6 5-10-2m2-6 1-.5m3-1.5 1-.5M2 11a9 9 0 014-7M2 7v4h4",
  check: "M4 12l5 5L20 6",
  down: "M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4",
  play: "M8 5l11 7-11 7V5Z",
  redo: "M4 11a8 8 0 118 9 8 8 0 01-7-4M4 5v6h6",
  frame:
    "M3 9V5q0-2 2-2h4m6 0h4q2 0 2 2v4M3 15v4q0 2 2 2h4m6 0h4q2 0 2-2v-4M9 10v1m6-1v1M9 14q3 3 6 0",
  calendar: "M4 5h16v16H4V5Zm4-3v6m8-6v6M4 11h16",
  arrow: "M5 12h14m-6-6 6 6-6 6",
};
export function icon(key, size = 20) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[key]}"/></svg>`;
}
