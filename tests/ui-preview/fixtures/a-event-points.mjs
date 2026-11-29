const role = (base, adjustment) => ({ default_points: base, adjustment, points_per_award: base + adjustment, award_count: 2, event_total: (base + adjustment) * 2 });
export default [
  { path: /^\/events\/\d+\/points$/, body: { department_id: 11, student: role(3, 2), department: role(6, -1) } },
];
